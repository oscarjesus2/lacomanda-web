import { of, Subject, throwError } from 'rxjs';
import Swal from 'sweetalert2';
import { DialogConfirmarPresenciaMesaComponent } from 'src/app/components/dialog-confirmar-presencia-mesa/dialog-confirmar-presencia-mesa.component';
import { Notificar } from 'src/app/shared/notificaciones';
import { VentaComponent } from './venta.component';

describe('VentaComponent - confirmar QR desde la mesa', () => {
  let component: VentaComponent;
  let contexto: jasmine.Spy;
  let confirmar: jasmine.Spy;
  let abrir: jasmine.Spy;
  const espacio = { IdEspacio: 2, Descripcion: 'MESA', Numero: 2 } as any;
  const solicitud = { IdSesion: 12, IdEspacio: 2, Espacio: 'MESA', Numero: 2, CodigoVisual: '455385' } as any;

  beforeEach(() => {
    component = Object.create(VentaComponent.prototype) as VentaComponent;
    component.turnoAbierto = { IdCaja: 1, IdTurno: 5 } as any;
    (component as any).solicitudesQrPorEspacio = new Map([[2, solicitud]]);
    (component as any).confirmacionesQrEnCurso = new Set<number>();
    (component as any).storageService = { getCurrentIP: () => 'caja' };
    contexto = jasmine.createSpy('consultarContexto').and.returnValue(of({ Data: {
      TienePedidoAbierto: true, RequiereNumeroPersonas: false
    } }));
    confirmar = jasmine.createSpy('confirmar').and.returnValue(of({ Data: true }));
    abrir = jasmine.createSpy('open').and.returnValue({ afterClosed: () => of(0) });
    (component as any).mesaClienteService = { consultarContextoConfirmacion: contexto, confirmar };
    (component as any).dialog = { open: abrir };
    spyOn(Notificar, 'exito');
    spyOn(Swal, 'fire').and.returnValue(Promise.resolve({} as any));
  });

  it('reutiliza la confirmación compartida sin pedir personas para un pedido abierto', async () => {
    await (component as any).confirmarSolicitudQr(espacio, solicitud);
    expect(contexto).toHaveBeenCalledOnceWith(12);
    expect(abrir).toHaveBeenCalledWith(DialogConfirmarPresenciaMesaComponent, jasmine.objectContaining({
      data: jasmine.objectContaining({ codigoVisual: '455385', requiereNumeroPersonas: false })
    }));
    expect(confirmar).toHaveBeenCalledOnceWith(12, {
      IdCaja: 1, IdTurno: 5, NroPax: 0, IdentificadorEstacion: 'caja'
    });
    expect((component as any).solicitudesQrPorEspacio.has(2)).toBeFalse();
  });

  it('solicita y envía el número de personas para una mesa sin pedido', async () => {
    contexto.and.returnValue(of({ Data: { TienePedidoAbierto: false, RequiereNumeroPersonas: true } }));
    abrir.and.returnValue({ afterClosed: () => of(4) });
    await (component as any).confirmarSolicitudQr(espacio, solicitud);
    expect(abrir.calls.mostRecent().args[1].data.requiereNumeroPersonas).toBeTrue();
    expect(confirmar.calls.mostRecent().args[1].NroPax).toBe(4);
  });

  it('no confirma ni elimina la solicitud si se cancela', async () => {
    abrir.and.returnValue({ afterClosed: () => of(undefined) });
    await (component as any).confirmarSolicitudQr(espacio, solicitud);
    expect(confirmar).not.toHaveBeenCalled();
    expect((component as any).solicitudesQrPorEspacio.has(2)).toBeTrue();
  });

  it('no confirma ni elimina la solicitud si no se puede consultar el estado', async () => {
    contexto.and.returnValue(throwError(() => new Error('Sin conexión')));
    await (component as any).confirmarSolicitudQr(espacio, solicitud);
    expect(abrir).not.toHaveBeenCalled();
    expect(confirmar).not.toHaveBeenCalled();
    expect((component as any).solicitudesQrPorEspacio.has(2)).toBeTrue();
  });

  it('evita abrir dos confirmaciones para la misma solicitud', async () => {
    const respuesta = new Subject<any>();
    contexto.and.returnValue(respuesta);
    const primera = (component as any).confirmarSolicitudQr(espacio, solicitud);
    await (component as any).confirmarSolicitudQr(espacio, solicitud);
    expect(contexto).toHaveBeenCalledTimes(1);
    respuesta.next({ Data: { TienePedidoAbierto: true, RequiereNumeroPersonas: false } });
    respuesta.complete();
    await primera;
    expect(abrir).toHaveBeenCalledTimes(1);
    expect(confirmar).toHaveBeenCalledTimes(1);
  });
});
