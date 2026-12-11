import { ElementRef, NgZone } from '@angular/core';
import { fakeAsync, tick } from '@angular/core/testing';
import { ContextoTableroDirective } from './contexto-tablero.directive';

describe('Gesto contextual sobre una ficha de Caja', () => {
  let boton: HTMLButtonElement;
  let gesto: ContextoTableroDirective;
  let menu: jasmine.Spy;
  let pedido: jasmine.Spy;

  beforeEach(() => {
    boton = document.createElement('button');
    gesto = new ContextoTableroDirective(new ElementRef(boton), new NgZone({ enableLongStackTrace: false }));
    gesto.appContextoTablero = true;
    menu = jasmine.createSpy('menú');
    pedido = jasmine.createSpy('pedido');
    gesto.abrirContexto.subscribe(menu);
    boton.addEventListener('click', pedido);
  });

  afterEach(() => gesto.ngOnDestroy());

  function tocar(tipo = 'pointerdown', x = 12): PointerEvent {
    return new PointerEvent(tipo, { pointerType: 'touch', isPrimary: true, clientX: x, clientY: 15 });
  }

  it('un clic derecho abre el menú una vez y cancela el menú nativo', () => {
    const evento = new MouseEvent('contextmenu', { cancelable: true, clientX: 35, clientY: 40 });
    boton.dispatchEvent(evento);
    expect(menu).toHaveBeenCalledOnceWith({ x: 35, y: 40 });
    expect(evento.defaultPrevented).toBeTrue();
    expect(pedido).not.toHaveBeenCalled();
  });

  it('mantener pulsado abre el menú una vez y consume el clic al soltar', fakeAsync(() => {
    boton.dispatchEvent(tocar());
    tick(600);
    boton.dispatchEvent(new MouseEvent('contextmenu', { cancelable: true }));
    boton.dispatchEvent(tocar('pointerup'));
    boton.dispatchEvent(new MouseEvent('click', { detail: 1 }));
    expect(menu).toHaveBeenCalledTimes(1);
    expect(pedido).not.toHaveBeenCalled();
    boton.dispatchEvent(tocar());
    boton.dispatchEvent(tocar('pointerup'));
    boton.dispatchEvent(new MouseEvent('click', { detail: 1 }));
    expect(pedido).toHaveBeenCalledTimes(1);
  }));

  it('un toque corto sigue seleccionando la ficha y deslizar permite recorrer el tablero', fakeAsync(() => {
    boton.dispatchEvent(tocar());
    tick(80);
    boton.dispatchEvent(tocar('pointerup'));
    boton.dispatchEvent(new MouseEvent('click', { detail: 1 }));
    boton.dispatchEvent(tocar());
    boton.dispatchEvent(tocar('pointermove', 45));
    tick(650);
    expect(menu).not.toHaveBeenCalled();
    expect(pedido).toHaveBeenCalledTimes(1);
  }));

  it('sin permiso ignora ambos gestos', fakeAsync(() => {
    gesto.appContextoTablero = false;
    boton.dispatchEvent(tocar());
    tick(650);
    const evento = new MouseEvent('contextmenu', { cancelable: true });
    boton.dispatchEvent(evento);
    expect(evento.defaultPrevented).toBeFalse();
    expect(menu).not.toHaveBeenCalled();
  }));
});
