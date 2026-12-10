import { HttpClient } from '@angular/common/http';
import { firstValueFrom, of } from 'rxjs';
import { LicenciaTenantService } from './licencia-tenant.service';

describe('LicenciaTenantService - licencia recibida en el inicio de sesión', () => {
  it('reutiliza la licencia y sus características sin otra petición', async () => {
    const http = jasmine.createSpyObj<HttpClient>('HttpClient', ['get']);
    const servicio = new LicenciaTenantService(http);
    servicio.inicializarConLicencia({
      Estado: 'EnPrueba', PlanCodigo: 'INTEGRAL', PlanNombre: 'Integral',
      Caracteristicas: [{ Codigo: 'CAJA', Nombre: 'Caja', Grupo: 'Operacion', TipoValor: 'Booleano', Habilitada: true }],
    });
    const estado = await firstValueFrom(servicio.obtenerEstado());
    expect(estado.licencia?.Estado).toBe('EnPrueba');
    expect(estado.habilitadas.has('CAJA')).toBeTrue();
    expect(http.get).not.toHaveBeenCalled();
  });

  it('al invalidar vuelve a consultar la licencia del negocio', async () => {
    const http = jasmine.createSpyObj<HttpClient>('HttpClient', ['get']);
    http.get.and.returnValue(of({ Data: null }) as any);
    const servicio = new LicenciaTenantService(http);
    servicio.inicializarConLicencia(null);
    servicio.invalidar();
    await firstValueFrom(servicio.obtenerEstado());
    expect(http.get).toHaveBeenCalledTimes(1);
  });
});
