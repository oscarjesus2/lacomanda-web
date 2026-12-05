import { Component, OnDestroy, OnInit } from '@angular/core';
import { Subscription, interval } from 'rxjs';
import { AvisoSesionService, EstadoAvisoSesion } from '../services/auth/aviso-sesion.service';

@Component({
  selector: 'app-aviso-sesion',
  template: `
    <aside *ngIf="estado as aviso" class="session-warning" aria-labelledby="session-warning-title">
      <div class="session-warning__icon"><mat-icon aria-hidden="true">schedule</mat-icon></div>
      <div class="session-warning__content">
        <strong id="session-warning-title">{{ segundos > 0 ? 'Tu sesión está por vencer' : 'Tu sesión podría haber finalizado' }}</strong>
        <p *ngIf="segundos > 0">Tiempo restante para renovarla</p>
        <p *ngIf="segundos <= 0">Comprueba tu sesión para continuar.</p>
        <div *ngIf="segundos > 0" class="session-warning__countdown" [attr.aria-label]="'Tiempo restante: ' + tiempoRestante">{{ tiempoRestante }}</div>
        <p *ngIf="aviso.error" class="session-warning__error" role="alert">No se pudo renovar. Comprueba tu conexión e inténtalo de nuevo.</p>
      </div>
      <button type="button" class="session-warning__action" [disabled]="aviso.renovando" (click)="renovar()">
        {{ aviso.renovando ? 'Renovando...' : aviso.error ? 'Reintentar' : 'Renovar sesión' }}
      </button>
    </aside>
  `,
})
export class AvisoSesionComponent implements OnInit, OnDestroy {
  estado: EstadoAvisoSesion | null = null;
  segundos = 0;
  private readonly suscripciones = new Subscription();
  private contador: Subscription | null = null;

  constructor(private readonly avisoSesion: AvisoSesionService) {}

  ngOnInit(): void {
    this.suscripciones.add(this.avisoSesion.estado$.subscribe(estado => {
      this.estado = estado;
      this.actualizarTiempo();
      if (estado && !this.contador) {
        this.contador = interval(1000).subscribe(() => this.actualizarTiempo());
      } else if (!estado) {
        this.detenerContador();
      }
    }));
  }

  ngOnDestroy(): void {
    this.suscripciones.unsubscribe();
    this.detenerContador();
  }

  get tiempoRestante(): string {
    const minutos = Math.floor(this.segundos / 60).toString().padStart(2, '0');
    const segundos = (this.segundos % 60).toString().padStart(2, '0');
    return `${minutos}:${segundos}`;
  }

  renovar(): void {
    this.avisoSesion.renovar();
  }

  private actualizarTiempo(): void {
    this.segundos = this.estado ? Math.max(0, Math.ceil((this.estado.expiracion - Date.now()) / 1000)) : 0;
  }

  private detenerContador(): void {
    this.contador?.unsubscribe();
    this.contador = null;
  }
}
