import { HttpErrorResponse } from '@angular/common/http';
import { Subject } from 'rxjs';
import { RenovacionSesionService, sesionInvalidada } from './renovacion-sesion.service';

describe('RenovacionSesionService', () => {
  it('comparte la renovación manual y la automática y guarda los tokens nuevos', () => {
    const respuesta = new Subject<any>();
    const sesion = { Token: 'anterior', RefreshToken: 'refresh-anterior', TenantID: 'restaurante' };
    const storage = {
      getCurrentSession: () => sesion,
      updateToken: jasmine.createSpy('updateToken'),
    };
    const keycloak = { refresh: jasmine.createSpy('refresh').and.returnValue(respuesta) };
    const servicio = new RenovacionSesionService(storage as any, keycloak as any);
    const resultados: string[] = [];

    servicio.renovar().subscribe(token => resultados.push(token));
    servicio.renovar().subscribe(token => resultados.push(token));
    respuesta.next({ access_token: 'nuevo', refresh_token: 'refresh-nuevo', refresh_expires_in: 1800 });
    respuesta.complete();

    expect(keycloak.refresh).toHaveBeenCalledOnceWith('refresh-anterior', 'restaurante');
    expect(storage.updateToken).toHaveBeenCalledOnceWith('nuevo', 'refresh-nuevo', 1800);
    expect(resultados).toEqual(['nuevo', 'nuevo']);
  });

  it('no reemplaza la sesión si el usuario salió durante la renovación', () => {
    const respuesta = new Subject<any>();
    let actual: any = { RefreshToken: 'refresh', TenantID: 'restaurante' };
    const storage = { getCurrentSession: () => actual, updateToken: jasmine.createSpy('updateToken') };
    const servicio = new RenovacionSesionService(storage as any, { refresh: () => respuesta } as any);
    let error: unknown;
    servicio.renovar().subscribe({ error: valor => error = valor });
    actual = null;
    respuesta.next({ access_token: 'nuevo', refresh_token: 'nuevo-refresh' });

    expect(error).toBeTruthy();
    expect(storage.updateToken).not.toHaveBeenCalled();
  });

  it('distingue un refresh rechazado de un fallo de conexión', () => {
    expect(sesionInvalidada(new HttpErrorResponse({ status: 400, error: { error: 'invalid_grant' } }))).toBeTrue();
    expect(sesionInvalidada(new HttpErrorResponse({ status: 0 }))).toBeFalse();
    expect(sesionInvalidada(new HttpErrorResponse({ status: 503 }))).toBeFalse();
  });
});
