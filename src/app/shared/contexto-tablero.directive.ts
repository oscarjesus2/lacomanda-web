import { Directive, ElementRef, EventEmitter, HostBinding, Input, NgZone, OnDestroy, Output } from '@angular/core';

export interface PuntoTablero { x: number; y: number; }

@Directive({ selector: '[appContextoTablero]' })
export class ContextoTableroDirective implements OnDestroy {
  @Output() abrirContexto = new EventEmitter<PuntoTablero>();
  @HostBinding('class.tablero-contextual') activo = false;

  private timer?: ReturnType<typeof setTimeout>;
  private inicio?: PointerEvent;
  private abierto = false;
  private listeners?: AbortController;

  constructor(private host: ElementRef<HTMLElement>, private zone: NgZone) {}

  @Input() set appContextoTablero(activo: boolean) {
    if (this.activo === activo) return;
    this.activo = activo;
    this.desconectar();
    if (!activo) return;
    const boton = this.host.nativeElement;
    this.listeners = new AbortController();
    const opciones = { signal: this.listeners.signal };
    this.zone.runOutsideAngular(() => {
      boton.addEventListener('contextmenu', event => this.menu(event), opciones);
      boton.addEventListener('pointerdown', event => this.iniciar(event), opciones);
      boton.addEventListener('pointermove', event => this.mover(event), opciones);
      for (const evento of ['pointerup', 'pointercancel', 'pointerleave']) {
        boton.addEventListener(evento, () => this.cancelar(), opciones);
      }
      boton.addEventListener('click', this.bloquearClic, { ...opciones, capture: true });
    });
  }

  // Captura el clic sintético antes de que Angular seleccione la mesa o añada el producto.
  private bloquearClic = (event: MouseEvent) => {
    if (this.abierto && event.detail !== 0) {
      event.preventDefault();
      event.stopImmediatePropagation();
      this.abierto = false;
    }
  };

  private iniciar(event: PointerEvent): void {
    this.cancelar();
    this.abierto = false;
    if (!event.isPrimary || event.button !== 0) return;
    this.inicio = event;
    this.timer = setTimeout(() => {
      if (this.activo) this.abrir(event);
    }, 550);
  }

  private mover(event: PointerEvent): void {
    if (this.inicio && Math.hypot(event.clientX - this.inicio.clientX, event.clientY - this.inicio.clientY) > 10) {
      this.cancelar();
    }
  }

  private cancelar(): void {
    clearTimeout(this.timer);
    this.inicio = undefined;
  }

  private menu(event: MouseEvent): void {
    event.preventDefault();
    event.stopPropagation();
    if (!this.abierto) this.abrir(event);
  }

  private abrir(event: MouseEvent): void {
    this.cancelar();
    this.abierto = true;
    const rect = this.host.nativeElement.getBoundingClientRect();
    this.zone.run(() => this.abrirContexto.emit(event.clientX || event.clientY
      ? { x: event.clientX, y: event.clientY }
      : { x: rect.left, y: rect.bottom }));
  }

  private desconectar(): void {
    this.cancelar();
    this.abierto = false;
    this.listeners?.abort();
  }

  ngOnDestroy(): void { this.desconectar(); }
}
