import { fakeAsync, tick } from '@angular/core/testing';
import { BehaviorSubject, Subject, throwError } from 'rxjs';
import { HttpErrorResponse } from '@angular/common/http';
import { AvisoSesionService } from './aviso-sesion.service';

describe('AvisoSesionService', () => {
  function crear(expiracion: number) {
    const refresh = `x.${btoa(JSON.stringify({ exp: Math.floor(expiracion / 1000) }))}.x`;
    const session: any = { Token: 'acceso', RefreshToken: refresh };
    const sesiones = new BehaviorSubject<any>(session);
    const storage = {
      sesion$: sesiones.asObservable(),
      getCurrentSession: () => sesiones.value,
      getRefreshToken: () => sesiones.value?.RefreshToken,
      logout: jasmine.createSpy('logout'),
    };
    const acciones = new Subject<void>();
    const referencia = { onAction: () => acciones.asObservable(), dismiss: jasmine.createSpy('dismiss') };
    const snackBar = { open: jasmine.createSpy('open').and.returnValue(referencia) };
    const renovacion = { renovar: jasmine.createSpy('renovar') };
    const servicio = new AvisoSesionService(storage as any, renovacion as any, snackBar as any, { run: (accion: any) => accion() } as any);
    return { servicio, sesiones, storage, acciones, snackBar, renovacion };
  }

  it('avisa cinco minutos antes y solo renueva al pulsar el botón', fakeAsync(() => {
    const caso = crear(Date.now() + 30 * 60 * 1000);
    caso.servicio.iniciar();
    tick(25 * 60 * 1000 - 1000);
    expect(caso.snackBar.open).not.toHaveBeenCalled();
    tick(1000);
    expect(caso.snackBar.open).toHaveBeenCalled();
    expect(caso.renovacion.renovar).not.toHaveBeenCalled();
    caso.servicio.detener();
  }));

  it('permite reintentar un fallo de conexión sin cerrar la sesión', fakeAsync(() => {
    const caso = crear(Date.now() + 60 * 1000);
    caso.renovacion.renovar.and.returnValue(throwError(() => new HttpErrorResponse({ status: 0 })));
    caso.servicio.iniciar();
    tick();
    caso.acciones.next();
    expect(caso.renovacion.renovar).toHaveBeenCalledTimes(1);
    expect(caso.storage.logout).not.toHaveBeenCalled();
    expect(caso.snackBar.open).toHaveBeenCalledWith(jasmine.stringMatching('No se pudo renovar'), 'Reintentar', jasmine.any(Object));
    caso.servicio.detener();
  }));

  it('cancela el aviso cuando el usuario cierra la sesión', fakeAsync(() => {
    const caso = crear(Date.now() + 30 * 60 * 1000);
    caso.servicio.iniciar();
    caso.sesiones.next(null);
    tick(30 * 60 * 1000);
    expect(caso.snackBar.open).not.toHaveBeenCalled();
    caso.servicio.detener();
  }));
});
