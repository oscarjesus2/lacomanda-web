import { Injectable, Injector } from '@angular/core';
import { Router } from '@angular/router';
import { Session } from '../models/session.models';
import { Usuario } from '../models/usuario.models';
import { KeycloakAuthService } from './auth/keycloak-auth.service';
import { LicenciaTenantService } from './licencia-tenant.service';
import { BehaviorSubject } from 'rxjs';

@Injectable({ providedIn: 'root' })
export class StorageService {
  private readonly store = localStorage;
  private currentSession: Session | null = null;
  private readonly sesionSubject = new BehaviorSubject<Session | null>(null);
  readonly sesion$ = this.sesionSubject.asObservable();

  constructor(
    private router: Router,
    private keycloakAuth: KeycloakAuthService,
    private injector: Injector,
  ) {
    this.currentSession = this.loadSessionData();
    this.sesionSubject.next(this.currentSession);
  }

  // ── Sesión ────────────────────────────────────────────────────────────────

  setCurrentSession(session: Session): void {
    const tenantAnterior = this.currentSession?.TenantID?.trim().toLowerCase();
    const tenantNuevo = session.TenantID?.trim().toLowerCase();

    // La licencia pertenece al tenant, no al navegador. Al seleccionar otra
    // sucursal/realm dentro de la misma SPA no se puede reutilizar el
    // shareReplay de la sesión anterior.
    if (tenantAnterior && tenantNuevo && tenantAnterior !== tenantNuevo) {
      this.injector.get(LicenciaTenantService).invalidar();
    }

    this.currentSession = session;
    this.store.setItem('currentSession', JSON.stringify(session));
    this.sesionSubject.next(session);
  }

  loadSessionData(): Session | null {
    const raw = this.store.getItem('currentSession');
    return raw ? (JSON.parse(raw) as Session) : null;
  }

  getCurrentSession(): Session | null {
    return this.currentSession;
  }

  removeCurrentSession(): void {
    this.store.removeItem('currentSession');
    this.currentSession = null;
    this.sesionSubject.next(null);
    this.injector.get(LicenciaTenantService).invalidar();
  }

  // ── Tokens ────────────────────────────────────────────────────────────────

  getCurrentToken(): string | null {
    return this.currentSession?.Token ?? null;
  }

  getRefreshToken(): string | null {
    return this.currentSession?.RefreshToken ?? null;
  }

  /** Actualiza el access_token (y opcionalmente el refresh_token) en la sesión persistida. */
  updateToken(accessToken: string, refreshToken?: string, refreshExpiresIn?: number): void {
    if (!this.currentSession) return;
    this.currentSession.Token = accessToken;
    if (refreshToken) this.currentSession.RefreshToken = refreshToken;
    this.currentSession.RefreshTokenExpiraEnUtc = Number.isFinite(refreshExpiresIn) && refreshExpiresIn > 0
      ? Date.now() + refreshExpiresIn * 1000
      : undefined;
    this.store.setItem('currentSession', JSON.stringify(this.currentSession));
    this.sesionSubject.next(this.currentSession);
  }

  // ── Usuario / extras ──────────────────────────────────────────────────────

  getCurrentUser(): Usuario | null {
    return this.currentSession?.User ?? null;
  }

  getCurrentIP(): string | null {
    return this.currentSession?.Ip ?? null;
  }

  getCurrentNombreSucursal(): string | null {
    return this.currentSession?.nombresucursal ?? null;
  }

  getBoletaRapida(): boolean {
    return this.currentSession?.boletaRapida ?? false;
  }

  isAuthenticated(): boolean {
    return !!this.getCurrentToken();
  }

  // ── Logout ────────────────────────────────────────────────────────────────

  logout(navigateToLogin = true): void {
    const refreshToken = this.getRefreshToken();
    const realm        = this.currentSession?.TenantID ?? '';
    this.removeCurrentSession();

    if (refreshToken && realm) {
      // Invalidar sesión en Keycloak (fire & forget — no bloqueamos la navegación)
      this.keycloakAuth.logout(refreshToken, realm).subscribe({
        error: () => { /* Keycloak puede estar caído — ignoramos */ }
      });
    }

    if (navigateToLogin) {
      this.router.navigate(['/iniciar-sesion']);
    }
  }
}
