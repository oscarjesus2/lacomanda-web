import { HttpErrorResponse } from '@angular/common/http';
import { FormBuilder } from '@angular/forms';
import { of, Subject } from 'rxjs';

import { LoginComponent } from './login.component';

describe('LoginComponent - progreso del retorno de Keycloak', () => {
  let component: LoginComponent;
  let indicatorHandle: {
    update: jasmine.Spy;
    close: jasmine.Spy;
  };
  let processingIndicator: { begin: jasmine.Spy };
  let spinner: { show: jasmine.Spy; hide: jasmine.Spy };
  let router: { navigateByUrl: jasmine.Spy };
  let keycloak: { completeLogin: jasmine.Spy };
  let tenantService: { getTenant: jasmine.Spy };

  beforeEach(() => {
    indicatorHandle = {
      update: jasmine.createSpy('update'),
      close: jasmine.createSpy('close'),
    };
    processingIndicator = {
      begin: jasmine.createSpy('begin').and.returnValue(indicatorHandle),
    };
    spinner = {
      show: jasmine.createSpy('show'),
      hide: jasmine.createSpy('hide'),
    };
    router = {
      navigateByUrl: jasmine.createSpy('navigateByUrl').and.resolveTo(true),
    };
    keycloak = {
      completeLogin: jasmine.createSpy('completeLogin').and.resolveTo(null),
    };
    tenantService = {
      getTenant: jasmine.createSpy('getTenant').and.returnValue(
        of({ Success: true, Data: [] }),
      ),
    };

    const textCatalog = {
      get: jasmine.createSpy('get').and.callFake((key: string) => key),
      setCulture: jasmine.createSpy('setCulture'),
    };

    component = new LoginComponent(
      {} as any,
      spinner as any,
      processingIndicator as any,
      new FormBuilder(),
      router as any,
      { snapshot: { queryParamMap: { get: () => null } } } as any,
      {} as any,
      keycloak as any,
      {} as any,
      {} as any,
      tenantService as any,
      {
        showError: jasmine.createSpy('showError'),
        showWarning: jasmine.createSpy('showWarning'),
      } as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
      textCatalog as any,
      {} as any,
      {} as any,
      {} as any,
      {} as any,
    );
  });

  afterEach(() => {
    localStorage.removeItem('pendingLogin');
    history.replaceState({}, '', '/');
  });

  it('muestra el indicador apenas detecta el callback de Keycloak', async () => {
    localStorage.setItem('pendingLogin', JSON.stringify({
      TenantId: 'tenant-1',
      Sucursal: 'Sucursal',
      Cultura: 'es-PE',
    }));
    history.replaceState({}, '', '/iniciar-sesion?code=code-1&state=state-1');

    const completed = await (component as any).tryCompleteRedirectLogin();

    expect(processingIndicator.begin).toHaveBeenCalledWith({
      title: 'validatingLoginTitle',
      message: 'validatingLoginMessage',
      hint: 'loginProcessingHint',
      icon: 'login',
    });
    expect(keycloak.completeLogin).toHaveBeenCalledWith('tenant-1');
    expect(indicatorHandle.close).toHaveBeenCalled();
    expect(completed).toBeFalse();
  });

  it('conserva la vista de pago pendiente y no reinicia Keycloak', async () => {
    localStorage.setItem('pendingLogin', JSON.stringify({
      TenantId: 'tenant-1',
      Sucursal: 'Lima',
      Cultura: 'es-PE',
    }));
    history.replaceState({}, '', '/iniciar-sesion?code=code-1&state=state-1');
    keycloak.completeLogin.and.resolveTo({
      token: 'token-1',
      refreshToken: 'refresh-1',
    });
    spyOn<any>(component, 'completarSesion').and.callFake(async () => {
      throw new HttpErrorResponse({
        status: 402,
        error: {
          ErrorCode: 'SUBSCRIPTION_PAYMENT_REQUIRED',
          Message: 'La suscripción está pendiente de pago.',
        },
      });
    });

    const completed = await (component as any).tryCompleteRedirectLogin();

    expect(completed).toBeTrue();
    expect(tenantService.getTenant).not.toHaveBeenCalled();
    expect(indicatorHandle.close).toHaveBeenCalled();
  });

  it('actualiza un único indicador mientras avanza el inicio de sesión', () => {
    (component as any).iniciarIndicadorLogin();
    (component as any).actualizarIndicadorLogin(
      'Preparando tu sesión',
      'Cargando permisos',
      'verified_user',
    );

    expect(processingIndicator.begin).toHaveBeenCalledTimes(1);
    expect(indicatorHandle.update).toHaveBeenCalledWith({
      title: 'Preparando tu sesión',
      message: 'Cargando permisos',
      icon: 'verified_user',
    });
  });

  it('mantiene el indicador hasta que termina la navegación', async () => {
    (component as any).iniciarIndicadorLogin();

    await (component as any).navegarTrasLogin('/dashboard');

    expect(router.navigateByUrl).toHaveBeenCalledWith('/dashboard');
    expect(indicatorHandle.close).toHaveBeenCalled();
    expect(spinner.hide).toHaveBeenCalled();
  });

  it('limpia el indicador si el componente se destruye', () => {
    (component as any).iniciarIndicadorLogin();

    component.ngOnDestroy();

    expect(indicatorHandle.close).toHaveBeenCalledTimes(1);
  });

  it('no considera completa una propuesta que todavía no fue guardada', () => {
    const propuesta = {
      IdConfig: 0,
      RazonSocial: 'La Comanda',
      NombreComercial: 'La Comanda - Lima',
      Direccion: 'Calle X',
      Telefono: '+51926612691',
      NumeroIdentificacion: '20616513339',
      IdTipoIdentidad: 'RUC',
    };

    expect((component as any).isConfigValid(propuesta)).toBeFalse();
  });

  it('acepta una configuración persistida con los datos obligatorios', () => {
    const configuracion = {
      IdConfig: 1,
      RazonSocial: 'La Comanda',
      NombreComercial: 'La Comanda - Lima',
      Direccion: 'Calle X',
      Telefono: '+51926612691',
      NumeroIdentificacion: '20616513339',
      IdTipoIdentidad: 'RUC',
    };

    expect((component as any).isConfigValid(configuracion)).toBeTrue();
  });
});


describe('LoginComponent - vinculación de caja en prueba', () => {
  let component: LoginComponent;
  let stationService: any;
  let identifier: any;
  let storage: any;
  let realtime: any;
  let auth: any;
  let sessionService: any;
  let configService: any;
  let dialog: any;
  let licencia: any;

  beforeEach(() => {
    stationService = jasmine.createSpyObj('stationService', ['assignTrialRegister', 'getAll']);
    stationService.assignTrialRegister.and.returnValue(of({ Success: true, Data: null }));
    stationService.getAll.and.returnValue(of({ Success: true, Data: [] }));
    identifier = jasmine.createSpyObj('identifier', [
      'getIdentifier', 'generateIdentifier', 'saveIdentifier', 'markStationLinkConfirmed',
    ]);
    identifier.getIdentifier.and.returnValue('');
    identifier.generateIdentifier.and.returnValue('equipo-123');
    storage = jasmine.createSpyObj('storage', ['setCurrentSession', 'removeCurrentSession']);
    realtime = jasmine.createSpyObj('realtime', ['restart']);
    auth = jasmine.createSpyObj('auth', ['getRoles', 'buildUsuarioFromToken']);
    auth.getRoles.and.returnValue(['admin']);
    auth.buildUsuarioFromToken.and.returnValue({ TipoCompu: 0 });
    sessionService = jasmine.createSpyObj('sessionService', ['registrarAhora']);
    sessionService.registrarAhora.and.resolveTo();
    licencia = jasmine.createSpyObj('licencia', ['obtenerEstado']);
    licencia.obtenerEstado.and.returnValue(of({ licencia: { Estado: 'EnPrueba' } }));
    configService = jasmine.createSpyObj('configService', ['get']);
    dialog = jasmine.createSpyObj('dialog', ['open']);
    component = new LoginComponent(
      dialog, { show() {}, hide() {} } as any,
      { begin: () => ({ update() {}, close() {} }) } as any,
      new FormBuilder(), { navigateByUrl: () => Promise.resolve(true) } as any,
      { snapshot: { queryParamMap: { get: () => null } } } as any,
      auth, {} as any, storage, stationService, {} as any,
      { showWarning() {} } as any, {} as any, configService, {} as any,
      {} as any, sessionService,
      { get: (key: string) => key, setCulture() {} } as any,
      identifier, { getDeviceType: () => 1 } as any, realtime, licencia,
    );
    spyOn<any>(component, 'inicializarCulturaUsuario');
    spyOn<any>(component, 'ensureConfigThenNavigate').and.callFake(
      (_target: string, callback?: () => void) => callback?.(),
    );
    spyOn<any>(component, 'navegarTrasLogin').and.resolveTo();
  });

  it('vincula el dispositivo y abre caja al recibir una asignación', async () => {
    stationService.assignTrialRegister.and.returnValue(of({ Success: true, Data: { Tipo: 2 } }));
    await (component as any).completarSesion(
      { token: 'token', refreshToken: 'refresh' },
      { TenantId: 'tenant', Sucursal: 'sucursal', Cultura: 'es-PE' },
    );
    expect(identifier.saveIdentifier).toHaveBeenCalledWith('equipo-123');
    expect(identifier.markStationLinkConfirmed).toHaveBeenCalledWith('equipo-123');
    expect(realtime.restart).toHaveBeenCalled();
    expect((component as any).navegarTrasLogin).toHaveBeenCalledWith('/caja');
  });

  it('sin asignación conserva el flujo existente y no guarda identificador', async () => {
    await (component as any).completarSesion(
      { token: 'token', refreshToken: 'refresh' },
      { TenantId: 'tenant', Sucursal: 'sucursal', Cultura: 'es-PE' },
    );
    expect(identifier.saveIdentifier).not.toHaveBeenCalled();
    expect((component as any).navegarTrasLogin).toHaveBeenCalledWith('/dashboard');
  });

  it('no intenta vincular una caja fuera de la prueba', async () => {
    licencia.obtenerEstado.and.returnValue(of({ licencia: { Estado: 'Activa' } }));
    await (component as any).completarSesion(
      { token: 'token', refreshToken: 'refresh' },
      { TenantId: 'tenant', Sucursal: 'sucursal', Cultura: 'es-PE' },
    );
    expect(stationService.assignTrialRegister).not.toHaveBeenCalled();
    expect((component as any).ensureConfigThenNavigate).toHaveBeenCalledWith('/dashboard');
  });

  it('espera a que se guarde la configuración inicial antes de vincular', async () => {
    const cierre = new Subject<boolean>();
    configService.get.and.returnValue(of({ IdConfig: 0 }));
    dialog.open.and.returnValue({ afterClosed: () => cierre.asObservable() });
    (component as any).ensureConfigThenNavigate.and.callThrough();
    stationService.assignTrialRegister.and.returnValue(of({ Success: true, Data: { Tipo: 2 } }));
    await (component as any).completarSesion(
      { token: 'token', refreshToken: 'refresh' },
      { TenantId: 'tenant', Sucursal: 'sucursal', Cultura: 'es-PE' },
    );
    expect(dialog.open).toHaveBeenCalled();
    expect(stationService.assignTrialRegister).not.toHaveBeenCalled();
    cierre.next(true);
    await Promise.resolve();
    await Promise.resolve();
    expect(stationService.assignTrialRegister).toHaveBeenCalled();
    expect((component as any).navegarTrasLogin).toHaveBeenCalledWith('/caja');
  });

  it('sin vinculación y con identificador conserva el destino habitual del cajero', async () => {
    auth.getRoles.and.returnValue(['caja']);
    auth.buildUsuarioFromToken.and.returnValue({ TipoCompu: 2 });
    component.CurrentIP = 'equipo-actual';
    await (component as any).completarSesion(
      { token: 'token', refreshToken: 'refresh' },
      { TenantId: 'tenant', Sucursal: 'sucursal', Cultura: 'es-PE' },
    );
    expect(stationService.getAll).toHaveBeenCalled();
    expect((component as any).navegarTrasLogin).toHaveBeenCalledWith('/dashboard');
  });

  it('no intenta vincular una caja para el mozo', async () => {
    auth.getRoles.and.returnValue(['mozo']);
    auth.buildUsuarioFromToken.and.returnValue({ TipoCompu: 1 });
    component.CurrentIP = 'equipo-mozo';
    await (component as any).completarSesion(
      { token: 'token', refreshToken: 'refresh' },
      { TenantId: 'tenant', Sucursal: 'sucursal', Cultura: 'es-PE' },
    );
    expect(stationService.assignTrialRegister).not.toHaveBeenCalled();
  });
});
