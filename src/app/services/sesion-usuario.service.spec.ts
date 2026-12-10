import { HttpClient } from '@angular/common/http';
import { NgZone } from '@angular/core';
import { of, throwError } from 'rxjs';
import { Session } from '../models/session.models';
import { Usuario } from '../models/usuario.models';
import { DeviceIdentifierService } from './device-identifier.service';
import { SesionUsuarioService } from './sesion-usuario.service';
import { StorageService } from './storage.service';
import { LicenciaTenantService } from './licencia-tenant.service';

describe('SesionUsuarioService', () => {
  let http: jasmine.SpyObj<HttpClient>;
  let storage: jasmine.SpyObj<StorageService>;
  let deviceIdentifier: jasmine.SpyObj<DeviceIdentifierService>;
  let session: Session;
  let service: SesionUsuarioService;
  let licencia: jasmine.SpyObj<LicenciaTenantService>;

  beforeEach(() => {
    http = jasmine.createSpyObj<HttpClient>('HttpClient', ['post', 'delete']);
    storage = jasmine.createSpyObj<StorageService>(
      'StorageService', ['getCurrentSession', 'getCurrentToken', 'logout'],
    );
    deviceIdentifier = jasmine.createSpyObj<DeviceIdentifierService>(
      'DeviceIdentifierService', ['getIdentifier'],
    );
    session = new Session('token-1', 'refresh-1', new Usuario(), 'est-1', 'tenant', 'Sucursal', 'es');
    storage.getCurrentSession.and.returnValue(session);
    storage.getCurrentToken.and.returnValue(session.Token);
    deviceIdentifier.getIdentifier.and.returnValue('est-1');
    licencia = jasmine.createSpyObj<LicenciaTenantService>('LicenciaTenantService', ['inicializarConLicencia']);
    service = new SesionUsuarioService(
      http, storage, deviceIdentifier, new NgZone({ enableLongStackTrace: false }), licencia,
    );
    spyOn<any>(service, 'conectar').and.resolveTo();
  });

  it('registra una sola vez aunque el token se renueve o cambie la ruta', async () => {
    http.post.and.returnValue(of({ Data: { SesionAnteriorCerrada: false } } as any));

    await service.registrarAhora();
    session.Token = 'token-renovado';
    await service.registrarAhora();
    service.iniciar();
    await Promise.resolve();

    expect(http.post).toHaveBeenCalledTimes(1);
  });

  it('reutiliza la licencia recibida en el registro de sesión', async () => {
    const datos = { Estado: 'EnPrueba', PlanCodigo: 'INTEGRAL', PlanNombre: 'Integral', Caracteristicas: [] };
    http.post.and.returnValue(of({ Data: { Licencia: datos } } as any));
    await service.registrarAhora(true);
    expect(licencia.inicializarConLicencia).toHaveBeenCalledWith(datos);
    expect(http.post).toHaveBeenCalledTimes(1);
  });

  it('no inicia la sesión cuando se exige una prueba y no está vigente', async () => {
    http.post.and.returnValue(of({ Data: { Licencia: null } } as any));
    await expectAsync(service.registrarAhora(true)).toBeRejectedWithError(
      'PRUEBA_NO_VIGENTE_PARA_DISPOSITIVO',
    );
    expect((service as any).conectar).not.toHaveBeenCalled();
    expect(licencia.inicializarConLicencia).not.toHaveBeenCalled();
  });

  it('mantiene la consulta habitual de licencia si el servidor no la incluye', async () => {
    http.post.and.returnValue(of({ Data: { SesionAnteriorCerrada: false } } as any));
    await service.registrarAhora();
    expect(licencia.inicializarConLicencia).not.toHaveBeenCalled();
  });

  it('permite reintentar si el registro falla', async () => {
    http.post.and.returnValue(throwError(() => new Error('sin conexión')));

    await expectAsync(service.registrarAhora()).toBeRejected();
    http.post.and.returnValue(of({ Data: { SesionAnteriorCerrada: false } } as any));
    await service.registrarAhora();

    expect(http.post).toHaveBeenCalledTimes(2);
  });
});
