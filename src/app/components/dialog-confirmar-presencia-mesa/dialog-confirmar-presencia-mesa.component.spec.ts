import { MatDialogRef } from '@angular/material/dialog';
import { DialogConfirmarPresenciaMesaComponent, DialogConfirmarPresenciaMesaData } from './dialog-confirmar-presencia-mesa.component';

describe('Confirmación de presencia en mesa', () => {
  function crear(requiereNumeroPersonas: boolean) {
    const ref = jasmine.createSpyObj<MatDialogRef<DialogConfirmarPresenciaMesaComponent, number>>('dialogRef', ['close']);
    const data: DialogConfirmarPresenciaMesaData = {
      espacio: 'Mesa',
      numero: 1,
      codigoVisual: '123456',
      tienePedidoAbierto: !requiereNumeroPersonas,
      requiereNumeroPersonas
    };
    return { component: new DialogConfirmarPresenciaMesaComponent(data, ref), ref };
  }

  it('confirma una mesa con pedido sin solicitar personas de nuevo', () => {
    const { component, ref } = crear(false);
    component.nroPax = null;
    component.confirmar();
    expect(ref.close).toHaveBeenCalledOnceWith(0);
  });

  it('exige un número entero positivo para una mesa sin pedido', () => {
    const { component, ref } = crear(true);
    component.nroPax = 0;
    component.confirmar();
    expect(ref.close).not.toHaveBeenCalled();
    component.nroPax = 2.5;
    component.confirmar();
    expect(ref.close).not.toHaveBeenCalled();
    component.nroPax = 4;
    component.confirmar();
    expect(ref.close).toHaveBeenCalledOnceWith(4);
  });

  it('respeta el máximo configurado por el acceso directo', () => {
    const { component, ref } = crear(true);
    component.data.maxNumeroPersonas = 99;
    component.nroPax = 100;
    component.confirmar();
    expect(ref.close).not.toHaveBeenCalled();
    component.nroPax = 99;
    component.confirmar();
    expect(ref.close).toHaveBeenCalledOnceWith(99);
  });
});
