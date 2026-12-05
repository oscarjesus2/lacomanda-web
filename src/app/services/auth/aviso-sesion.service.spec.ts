import { fakeAsync, tick } from '@angular/core/testing';
import { BehaviorSubject, of, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { AvisoSesionService, EstadoAvisoSesion } from './aviso-sesion.service';

describe('AvisoSesionService', () => {
  function crear(expiracion: number) {
    const refresh = `x.${btoa(JSON.stringify({ exp: Math.floor(expiracion / 1000) }))}.x`;
    const sesiones = new BehaviorSubject<any>({ Token: 'acceso', RefreshToken: refresh });
    const storage = {
      sesion$: sesiones.asObservable(),
      getCurrentSession: () => sesiones.value,
      logout: jasmine.createSpy('logout').and.callFake(() => sesiones.next(null)),
    };
    const snackBar = { open: jasmine.createSpy('open') };
    const renovacion = { renovar: jasmine.createSpy('renovar') };
    const servicio = new AvisoSesionService(storage as any, renovacion as any, snackBar as any, { run: (accion: any) => accion() } as any);
    let estado: EstadoAvisoSesion | null = null;
    servicio.estado$.subscribe(valor => estado = valor);
    return { servicio, sesiones, storage, renovacion, estado: () => estado };
  }

  it('avisa cinco minutos antes y solo renueva al pulsar el botón', fakeAsync(() => {
    const caso = crear(Date.now() + 30 * 60000);
    caso.servicio.iniciar();
    tick(25 * 60000 - 1000);
    expect(caso.estado()).toBeNull();
    tick(1000);
    expect(caso.estado()).not.toBeNull();
    expect(caso.renovacion.renovar).not.toHaveBeenCalled();
    caso.servicio.detener();
  }));

  it('permite reintentar un fallo de conexión sin cerrar la sesión', fakeAsync(() => {
    const caso = crear(Date.now() + 60000);
    caso.renovacion.renovar.and.returnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    caso.servicio.iniciar();
    caso.servicio.renovar();
    expect(caso.renovacion.renovar).toHaveBeenCalledTimes(1);
    expect(caso.storage.logout).not.toHaveBeenCalled();
    expect(caso.estado()?.error).toBeTrue();
    caso.servicio.detener();
  }));

  it('reprograma el aviso cuando se renueva la sesión', fakeAsync(() => {
    const caso = crear(Date.now() + 60000);
    caso.renovacion.renovar.and.callFake(() => {
      caso.sesiones.next({ Token: 'nuevo', RefreshTokenExpiraEnUtc: Date.now() + 30 * 60000 });
      return of('nuevo');
    });
    caso.servicio.iniciar();
    caso.servicio.renovar();
    expect(caso.estado()).toBeNull();
    tick(25 * 60000);
    expect(caso.estado()).not.toBeNull();
    caso.servicio.detener();
  }));

  it('cancela el aviso cuando el usuario cierra la sesión', fakeAsync(() => {
    const caso = crear(Date.now() + 30 * 60000);
    caso.servicio.iniciar();
    caso.sesiones.next(null);
    tick(30 * 60000);
    expect(caso.estado()).toBeNull();
    caso.servicio.detener();
  }));
});
