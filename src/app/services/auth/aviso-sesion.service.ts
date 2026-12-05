import { Injectable, NgZone } from '@angular/core';
import { MatSnackBar } from '@angular/material/snack-bar';
import { BehaviorSubject, Subscription } from 'rxjs';
import { StorageService } from '../storage.service';
import { jwtExpirationMs } from './token.utils';
import { RenovacionSesionService, sesionInvalidada } from './renovacion-sesion.service';

export interface EstadoAvisoSesion {
  expiracion: number;
  renovando: boolean;
  error: boolean;
}

@Injectable({ providedIn: 'root' })
export class AvisoSesionService {
  private readonly margenMaximoMs = 5 * 60 * 1000;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private suscripcion: Subscription | null = null;
  private readonly estadoSubject = new BehaviorSubject<EstadoAvisoSesion | null>(null);
  readonly estado$ = this.estadoSubject.asObservable();
  private readonly alVolver = () => this.zone.run(() => this.programar());

  constructor(
    private readonly storage: StorageService,
    private readonly renovacion: RenovacionSesionService,
    private readonly snackBar: MatSnackBar,
    private readonly zone: NgZone,
  ) {}

  iniciar(): void {
    if (this.suscripcion) return;
    this.suscripcion = this.storage.sesion$.subscribe(() => this.programar());
    window.addEventListener('focus', this.alVolver);
    document.addEventListener('visibilitychange', this.alVolver);
  }

  detener(): void {
    this.suscripcion?.unsubscribe();
    this.suscripcion = null;
    window.removeEventListener('focus', this.alVolver);
    document.removeEventListener('visibilitychange', this.alVolver);
    this.limpiar();
  }

  private programar(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    const session = this.storage.getCurrentSession();
    const expiracion = this.obtenerExpiracion();
    if (!session?.Token || expiracion === null) {
      this.estadoSubject.next(null);
      return;
    }

    const espera = Math.max(0, expiracion - Date.now() - this.margenMaximoMs);
    if (espera === 0) {
      const anterior = this.estadoSubject.value;
      if (!anterior || anterior.expiracion !== expiracion) {
        this.estadoSubject.next({ expiracion, renovando: false, error: false });
      }
      return;
    }

    this.estadoSubject.next(null);
    this.timer = setTimeout(() => this.programar(), Math.min(espera, 2147483647));
  }

  renovar(): void {
    const session = this.storage.getCurrentSession();
    const estado = this.estadoSubject.value;
    if (!session || !estado || estado.renovando) return;
    this.estadoSubject.next({ ...estado, renovando: true, error: false });
    this.renovacion.renovar().subscribe({
      next: () => {
        const actual = this.estadoSubject.value;
        if (actual?.renovando) this.estadoSubject.next({ ...actual, renovando: false });
      },
      error: error => {
        if (this.storage.getCurrentSession() !== session) return;
        if (sesionInvalidada(error)) {
          this.storage.logout();
          this.snackBar.open('Tu sesión ha finalizado. Inicia sesión nuevamente.', 'Entendido', { duration: 10000 });
          return;
        }
        const actual = this.estadoSubject.value;
        if (actual) this.estadoSubject.next({ ...actual, renovando: false, error: true });
      },
    });
  }

  private limpiar(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    this.estadoSubject.next(null);
  }

  private obtenerExpiracion(): number | null {
    const session = this.storage.getCurrentSession();
    const fechas = [jwtExpirationMs(session?.RefreshToken), session?.RefreshTokenExpiraEnUtc]
      .filter((fecha): fecha is number => typeof fecha === 'number' && Number.isFinite(fecha) && fecha > 0);
    return fechas.length ? Math.min(...fechas) : null;
  }
}
