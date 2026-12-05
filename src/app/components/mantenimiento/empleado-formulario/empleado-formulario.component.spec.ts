import { NgForm } from '@angular/forms';
import { of, Subject, throwError } from 'rxjs';
import { Empleado } from 'src/app/models/empleado.models';
import { EmpleadoService } from 'src/app/services/empleado.service';
import { Notificar } from 'src/app/shared/notificaciones';
import { EmpleadoFormularioComponent } from './empleado-formulario.component';

describe('EmpleadoFormularioComponent', () => {
  let component: EmpleadoFormularioComponent;
  let service: jasmine.SpyObj<EmpleadoService>;

  beforeEach(() => {
    service = jasmine.createSpyObj('EmpleadoService', ['createEmpleado', 'updateEmpleado']);
    component = new EmpleadoFormularioComponent(service);
    component.empleadoForm = { invalid: false, controls: {} } as NgForm;
    spyOn(Notificar, 'exito');
  });

  it('crea el empleado y comunica el resultado a quien utiliza el formulario', () => {
    const creado = { IdEmpleado: 12, Nombre: 'Ana' } as Empleado;
    service.createEmpleado.and.returnValue(of({ Success: true, Data: creado, Message: '' }));
    const guardado = spyOn(component.guardado, 'emit');
    component.onSubmit();
    expect(service.createEmpleado).toHaveBeenCalledOnceWith(component.empleado);
    expect(guardado).toHaveBeenCalledOnceWith(creado);
  });

  it('utiliza la actualizacion cuando se edita un empleado', () => {
    component.empleado = { IdEmpleado: 3, Nombre: 'Ana' } as Empleado;
    service.updateEmpleado.and.returnValue(of({ Success: true, Data: component.empleado, Message: '' }));
    component.onSubmit();
    expect(service.updateEmpleado).toHaveBeenCalledOnceWith(component.empleado);
    expect(service.createEmpleado).not.toHaveBeenCalled();
  });

  it('no envia un formulario invalido y marca sus campos', () => {
    const control = { markAsTouched: jasmine.createSpy(), markAsDirty: jasmine.createSpy() };
    component.empleadoForm = { invalid: true, controls: { nombre: control } } as unknown as NgForm;
    component.onSubmit();
    expect(control.markAsTouched).toHaveBeenCalled();
    expect(service.createEmpleado).not.toHaveBeenCalled();
  });

  it('impide guardar dos veces mientras hay una solicitud pendiente y permite reintentar tras un error', () => {
    const respuesta = new Subject<any>();
    service.createEmpleado.and.returnValues(respuesta, throwError(() => new Error('red')));
    component.onSubmit();
    component.onSubmit();
    expect(service.createEmpleado).toHaveBeenCalledTimes(1);
    respuesta.error(new Error('red'));
    expect(component.guardando).toBeFalse();
    component.onSubmit();
    expect(service.createEmpleado).toHaveBeenCalledTimes(2);
    expect(component.guardando).toBeFalse();
  });
});
