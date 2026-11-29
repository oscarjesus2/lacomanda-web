import { Injectable } from '@angular/core';
import { HttpErrorResponse } from '@angular/common/http';
import { Observable, throwError } from 'rxjs';
import { finalize, map, shareReplay } from 'rxjs/operators';
import { StorageService } from '../storage.service';
import { KeycloakAuthService } from './keycloak-auth.service';

/** Comparte una renovación entre el aviso y las peticiones que reciban 401. */
@Injectable({ providedIn: 'root' })
export class RenovacionSesionService {
  private pendiente$: Observable<string> | null = null;

  constructor(
    private readonly storage: StorageService,
    private readonly keycloak: KeycloakAuthService,
  ) {}

  renovar(): Observable<string> {
    if (this.pendiente$) return this.pendiente$;

    const session = this.storage.getCurrentSession();
    if (!session?.RefreshToken || !session.TenantID) {
      return throwError(() => new Error('No hay una sesión disponible para renovar.'));
    }

    this.pendiente$ = this.keycloak.refresh(session.RefreshToken, session.TenantID).pipe(
      map(response => {
        if (this.storage.getCurrentSession() !== session) {
          throw new Error('La sesión cambió durante la renovación.');
        }
        this.storage.updateToken(response.access_token, response.refresh_token, response.refresh_expires_in);
        return response.access_token;
      }),
      finalize(() => { this.pendiente$ = null; }),
      shareReplay({ bufferSize: 1, refCount: false }),
    );
    return this.pendiente$;
  }
}

export function sesionInvalidada(error: unknown): boolean {
  return error instanceof HttpErrorResponse
    && error.status === 400
    && error.error?.error === 'invalid_grant';
}
