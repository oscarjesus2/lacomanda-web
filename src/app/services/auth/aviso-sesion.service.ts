import { Injectable, NgZone } from '@angular/core';
import { MatSnackBar, MatSnackBarRef, TextOnlySnackBar } from '@angular/material/snack-bar';
import { Subscription } from 'rxjs';
import { StorageService } from '../storage.service';
import { jwtExpirationMs } from './token.utils';
import { RenovacionSesionService, sesionInvalidada } from './renovacion-sesion.service';

/** Avisa antes del vencimiento declarado, sin renovar sin intervención del usuario. */
@Injectable({ providedIn: 'root' })
export class AvisoSesionService {
  private readonly margenMaximoMs = 5 * 60 * 1000;
  private timer: ReturnType<typeof setTimeout> | null = null;
  private aviso: MatSnackBarRef<TextOnlySnackBar> | null = null;
  private suscripcion: Subscription | null = null;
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
    this.limpiar();
    const session = this.storage.getCurrentSession();
    const expiracion = this.obtenerExpiracion();
    if (!session?.Token || expiracion === null) return;

    const restante = expiracion - Date.now();
    if (restante <= 0) {
      this.mostrarAviso(true);
      return;
    }

    const espera = Math.max(0, restante - this.margenMaximoMs);
    const maximoTimer = 2147483647;
    this.timer = espera > maximoTimer
      ? setTimeout(() => this.programar(), maximoTimer)
      : setTimeout(() => this.mostrarAviso(false), espera);
  }

  private mostrarAviso(posiblementeCaducada: boolean): void {
    this.aviso = this.snackBar.open(
      posiblementeCaducada
        ? 'Tu sesión podría haber finalizado. Compruébala para continuar.'
        : 'Tu sesión está próxima a vencer. Renuévala para continuar.',
      'Renovar sesión',
      { duration: 0, horizontalPosition: 'center', verticalPosition: 'top' },
    );
    this.aviso.onAction().subscribe(() => this.renovar());
    if (!posiblementeCaducada) {
      const expiracion = this.obtenerExpiracion();
      if (expiracion !== null) {
        this.timer = setTimeout(() => this.mostrarAviso(true), Math.max(0, expiracion - Date.now()));
      }
    }
  }

  private renovar(): void {
    const session = this.storage.getCurrentSession();
    if (!session) return;
    this.renovacion.renovar().subscribe({
      error: error => {
        if (this.storage.getCurrentSession() !== session) return;
        if (sesionInvalidada(error)) {
          this.storage.logout();
          this.snackBar.open('Tu sesión ha finalizado. Inicia sesión nuevamente.', 'Entendido', { duration: 10000 });
          return;
        }
        this.aviso = this.snackBar.open(
          'No se pudo renovar la sesión. Comprueba la conexión e inténtalo de nuevo.',
          'Reintentar',
          { duration: 0, horizontalPosition: 'center', verticalPosition: 'top' },
        );
        this.aviso.onAction().subscribe(() => this.renovar());
      },
    });
  }

  private limpiar(): void {
    if (this.timer !== null) clearTimeout(this.timer);
    this.timer = null;
    this.aviso?.dismiss();
    this.aviso = null;
  }

  private obtenerExpiracion(): number | null {
    const session = this.storage.getCurrentSession();
    const fechas = [jwtExpirationMs(session?.RefreshToken), session?.RefreshTokenExpiraEnUtc]
      .filter((fecha): fecha is number => typeof fecha === 'number' && Number.isFinite(fecha) && fecha > 0);
    return fechas.length ? Math.min(...fechas) : null;
  }
}
