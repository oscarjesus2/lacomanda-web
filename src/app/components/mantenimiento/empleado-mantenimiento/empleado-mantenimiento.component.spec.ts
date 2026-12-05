import { of } from 'rxjs';
import { MatDialogRef } from '@angular/material/dialog';
import { NgxSpinnerService } from 'ngx-spinner';
import { Empleado } from '../../../models/empleado.models';
import { EmpleadoService } from '../../../services/empleado.service';
import { EmpleadoMantenimientoComponent } from './empleado-mantenimiento.component';

describe('EmpleadoMantenimientoComponent', () => {
  let component: EmpleadoMantenimientoComponent;
  let employees: Empleado[];

  beforeEach(() => {
    employees = [
      { Nombre: 'Ana', Dni: '123', Direccion: null, EsTaxista: false } as Empleado,
      { Nombre: 'Luis', Dni: '456', Direccion: 'Lima', EsTaxista: true } as Empleado,
      { Nombre: 'Eva', Dni: '789', Direccion: '', EsTaxista: 1 } as unknown as Empleado,
    ];
    const service = { getAllEmpleados: () => of({ Success: true, Data: employees }) };
    const spinner = { show: () => {}, hide: () => {} };
    component = new EmpleadoMantenimientoComponent(
      {} as MatDialogRef<EmpleadoMantenimientoComponent>,
      service as EmpleadoService,
      spinner as NgxSpinnerService,
    );
  });

  it('detecta taxistas en toda la lista y los excluye por defecto', () => {
    component.cargarEmpleados();
    expect(component.hayTaxistas).toBeTrue();
    expect(component.incluirTaxistas).toBeFalse();
    expect(component.filteredEmpleados.data.map(empleado => empleado.Nombre)).toEqual(['Ana']);
  });

  it('combina la búsqueda con la opción de incluir taxistas y la conserva al recargar', () => {
    component.cargarEmpleados();
    component.filtroEmpleado = '456';
    component.applyFilter();
    expect(component.filteredEmpleados.data.length).toBe(0);
    component.incluirTaxistas = true;
    component.applyFilter();
    expect(component.filteredEmpleados.data.map(empleado => empleado.Nombre)).toEqual(['Luis']);
    component.cargarEmpleados();
    expect(component.filteredEmpleados.data.map(empleado => empleado.Nombre)).toEqual(['Luis']);
    component.filtroEmpleado = '';
    component.applyFilter();
    expect(component.filteredEmpleados.data.length).toBe(3);
  });

  it('oculta la opción si no existe ningún taxista', () => {
    employees = employees.slice(0, 1);
    component.cargarEmpleados();
    expect(component.hayTaxistas).toBeFalse();
    expect(component.filteredEmpleados.data.length).toBe(1);
  });
});
