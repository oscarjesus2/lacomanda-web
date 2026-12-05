import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { NgForm } from '@angular/forms';
import { Subject } from 'rxjs';
import { NgxSpinnerService } from 'ngx-spinner';
import { Empleado } from 'src/app/models/empleado.models';
import { Usuario } from 'src/app/models/usuario.models';
import { EmpleadoService } from 'src/app/services/empleado.service';
import { LicenciaTenantService } from 'src/app/services/licencia-tenant.service';
import { Nivel_UsuarioService } from 'src/app/services/nivel_usuario.service';
import { UsuarioService } from 'src/app/services/usuario.service';
import { UsuariosMantenimientoComponent } from './usuarios-mantenimiento.component';

describe('creacion de empleado desde usuarios', () => {
  let component: UsuariosMantenimientoComponent;
  let cerrado: Subject<Empleado | undefined>;
  let dialog: jasmine.SpyObj<MatDialog>;
  let servicioUsuario: jasmine.SpyObj<UsuarioService>;

  beforeEach(() => {
    cerrado = new Subject<Empleado | undefined>();
    dialog = jasmine.createSpyObj('MatDialog', ['open']);
    dialog.open.and.returnValue({ afterClosed: () => cerrado.asObservable() } as MatDialogRef<any>);
    servicioUsuario = jasmine.createSpyObj('UsuarioService', ['createUsuario', 'updateUsuario']);
    component = new UsuariosMantenimientoComponent({} as MatDialogRef<UsuariosMantenimientoComponent>, dialog,
      servicioUsuario, {} as NgxSpinnerService, {} as EmpleadoService,
      {} as Nivel_UsuarioService, {} as LicenciaTenantService);
    component.listEmpleado = [{ IdEmpleado: 1, Nombre: 'Anterior' } as Empleado];
    component.empleadosFiltrados = component.listEmpleado;
    const control = { markAsDirty: jasmine.createSpy(), markAsTouched: jasmine.createSpy(), setErrors: jasmine.createSpy() };
    component.usuarioForm = { controls: { empleado: control }, invalid: false } as unknown as NgForm;
  });

  it('selecciona el nuevo empleado sin perder los datos del usuario', () => {
    component.usuario.NombreUsuario = 'cajero';
    component.onEmpleadoSeleccionado(component.crearEmpleadoOpcion);
    cerrado.next({ IdEmpleado: 2, Nombre: 'Nuevo' } as Empleado);
    expect(component.usuario.IdEmpleado).toBe(2);
    expect(component.usuario.NombreUsuario).toBe('cajero');
    expect(component.displayEmpleado(2)).toBe('Nuevo');
  });

  it('conserva el empleado anterior si se cancela', () => {
    component.onEdit({ IdEmpleado: 1, PuedeEditar: true } as Usuario);
    component.onEmpleadoSeleccionado(component.crearEmpleadoOpcion);
    cerrado.next(undefined);
    expect(component.usuario.IdEmpleado).toBe(1);
  });

  it('rechaza texto que no es una seleccion valida', () => {
    component.usuario.IdEmpleado = 'empleado inexistente' as any;
    component.onSubmit();
    expect(component.usuarioForm.controls['empleado'].setErrors).toHaveBeenCalledWith({ empleadoInvalido: true });
    expect(servicioUsuario.createUsuario).not.toHaveBeenCalled();
  });
});
