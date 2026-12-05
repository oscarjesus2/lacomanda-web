import { Component, OnInit, ViewChild } from '@angular/core';
import { Usuario } from '../../../models/usuario.models';

import Swal from 'sweetalert2';
import { MatDialog, MatDialogRef } from '@angular/material/dialog';
import { EmpleadoFormularioDialogComponent } from '../empleado-formulario/empleado-formulario-dialog.component';
import { NgForm } from '@angular/forms';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { NgxSpinnerService } from 'ngx-spinner';
import { UsuarioService } from 'src/app/services/usuario.service';
import { EmpleadoService } from 'src/app/services/empleado.service';
import { Empleado } from 'src/app/models/empleado.models';
import { Nivel_UsuarioService } from 'src/app/services/nivel_usuario.service';
import { Nivel_Usuario } from 'src/app/models/nivel_usuario.models';
import { NivelUsuarioEnum } from 'src/app/enums/enum';
import { Notificar } from 'src/app/shared/notificaciones';
import { LicenciaTenantService } from 'src/app/services/licencia-tenant.service';
import { CARACTERISTICAS_LICENCIA } from 'src/app/constants/caracteristicas-licencia';

@Component({
  selector: 'app-usuarios-mantenimiento',
  templateUrl: './usuarios-mantenimiento.component.html',
  styleUrls: ['./usuarios-mantenimiento.component.css']
})
export class UsuariosMantenimientoComponent implements OnInit {
  @ViewChild('usuarioForm') usuarioForm: NgForm;
  usuario: Usuario = new Usuario();
  usuarios: Usuario[] = [];
  filteredusuarios= new MatTableDataSource<Usuario>([]);
  filtrousuario: string = '';
  listEmpleado: Empleado[] = [];
  listNivelUsuario: Nivel_Usuario[] = [];
  showForm: boolean = false; // Controla la visibilidad del formulario
  displayedColumns: string[] = ['username', 'niveldescripcion','activo', 'actions'];
  empleadosFiltrados: Empleado[];
  limiteUsuarios: number | null = null;
  puedeConfigurarDashboardReportes = false;
  readonly crearEmpleadoOpcion = '__nuevo_empleado__';
  private ultimoEmpleadoSeleccionado: number | null = null;
  private empleadosCreados: Empleado[] = [];
  private usuarioEditadoEstabaActivo = false;

  get usuariosActivos(): number {
    return this.usuarios.filter(usuario => usuario.Activo).length;
  }

  constructor(
    private dialogRef: MatDialogRef<UsuariosMantenimientoComponent >,
    private dialog: MatDialog,
    private usuarioService: UsuarioService,
    private spinnerService: NgxSpinnerService,
    private empleadoService: EmpleadoService,
    private nivelUsuarioService: Nivel_UsuarioService,
    private licenciaTenantService: LicenciaTenantService) {}
    @ViewChild(MatPaginator) set paginator(value: MatPaginator) {
      if (value) {
        this.filteredusuarios.paginator = value;
      }
    }

  
  async enviarRestablecimientoPassword(): Promise<void> {
    if (this.usuarioForm?.dirty) {
      await Swal.fire({
        title: 'Guarda los cambios primero',
        text: 'Antes de enviar el enlace, guarda los cambios del usuario para asegurar que llegue al correo correcto.',
        icon: 'info',
        confirmButtonText: 'Entendido',
      });
      return;
    }

    const confirmacion = await Swal.fire({
      title: 'Enviar enlace de contraseña',
      text: `Enviaremos a ${this.usuario.Email} un enlace seguro para establecer una nueva contraseña.`,
      icon: 'question',
      showCancelButton: true,
      confirmButtonText: 'Enviar enlace',
      cancelButtonText: 'Cancelar',
    });
    if (!confirmacion.isConfirmed) {
      return;
    }

    this.spinnerService.show();
    this.usuarioService
      .solicitarRestablecimientoPassword(this.usuario.IdUsuario)
      .subscribe({
        next: response => {
          this.spinnerService.hide();
          Swal.fire(
            'Enlace enviado',
            response.Message || `Hemos enviado las instrucciones a ${this.usuario.Email}.`,
            'success',
          );
        },
        error: () => this.spinnerService.hide(),
      });
  }

  ngOnInit(): void {
    this.licenciaTenantService
      .obtenerLimite(CARACTERISTICAS_LICENCIA.LimiteUsuarios)
      .subscribe(limite => (this.limiteUsuarios = limite));
    this.cargarusuarios();
    this.cargarEmpleados();
    this.cargarNivelUsuario();
    this.cargarPermisoDashboardReportes();
  }

  private cargarPermisoDashboardReportes(): void {
    this.usuarioService.getUsuarioActual().subscribe({
      next: response => {
        const usuarioActual = response.Data;
        this.puedeConfigurarDashboardReportes =
          usuarioActual?.EsUsuarioSoporteLaComanda === true ||
          usuarioActual?.IdNivel === NivelUsuarioEnum.Gerente;
      },
      error: () => (this.puedeConfigurarDashboardReportes = false),
    });
  }

  cargarusuarios(): void {
  this.spinnerService.show(); 
  this.usuarioService.getAllUsuarios().subscribe(response => {
    if (response.Success) {
      // fuerza IdEmpleado a number
      this.usuarios = response.Data.map((u: any) => ({
        ...u,
        IdEmpleado: u.IdEmpleado != null ? Number(u.IdEmpleado) : null
      }));
      this.filteredusuarios.data = this.usuarios;
    } else {
      Swal.fire('Error', response.Message || 'Error al cargar los usuarios', 'error');
    }
    this.spinnerService.hide();
  });
}

cargarEmpleados(): void {
  this.spinnerService.show();   
  this.empleadoService.getAllEmpleados().subscribe(response => {
    if (response.Success) {
      // fuerza IdEmpleado a number
      this.listEmpleado = response.Data.map((e: any) => ({
        ...e,
        IdEmpleado: Number(e.IdEmpleado)
      }));
      this.empleadosCreados.forEach(creado => {
        if (!this.listEmpleado.some(empleado => empleado.IdEmpleado === creado.IdEmpleado)) {
          this.listEmpleado.push(creado);
        }
      });
      this.empleadosFiltrados = this.listEmpleado;

      this.spinnerService.hide();
    } else {
      this.spinnerService.hide();
      Swal.fire('Error', response.Message || 'Error al cargar los empleados', 'error');
    }
  });
}
  onInputChange(valor: string): void {
    this.filtrarEmpleados(valor);
  }

  onEmpleadoSeleccionado(valor: number | string): void {
    if (valor !== this.crearEmpleadoOpcion) {
      this.ultimoEmpleadoSeleccionado = Number(valor);
      return;
    }

    this.usuario.IdEmpleado = this.ultimoEmpleadoSeleccionado;
    this.dialog.open(EmpleadoFormularioDialogComponent, {
      width: '700px',
      maxWidth: '95vw',
      disableClose: true,
    }).afterClosed().subscribe((empleado: Empleado | undefined) => {
      if (!empleado) {
        this.empleadosFiltrados = this.listEmpleado;
        return;
      }
      const nuevo = { ...empleado, IdEmpleado: Number(empleado.IdEmpleado) };
      this.empleadosCreados = [...this.empleadosCreados.filter(item => item.IdEmpleado !== nuevo.IdEmpleado), nuevo];
      this.listEmpleado = [...this.listEmpleado.filter(item => item.IdEmpleado !== nuevo.IdEmpleado), nuevo];
      this.empleadosFiltrados = this.listEmpleado;
      this.usuario.IdEmpleado = nuevo.IdEmpleado;
      this.ultimoEmpleadoSeleccionado = nuevo.IdEmpleado;
      this.usuarioForm?.controls['empleado']?.markAsDirty();
    });
  }

  onNivelUsuarioChange(): void {
    if (this.usuario.IdNivel !== NivelUsuarioEnum.Administrador) {
      this.usuario.PuedeVerDashboardReportes = false;
    }
  }

  filtrarEmpleados(valor: string) {
    const filtro = valor.toLowerCase();
    this.empleadosFiltrados = this.listEmpleado.filter(empleado =>
      empleado.Nombre.toLowerCase().includes(filtro)
    );
  }

  // onOptionSelected(empleado: any) {
  //   this.usuario.NombreEmpleado = empleado;
  //   this.usuario.IdEmpleado = empleado;
  // }

  displayEmpleado = (value: number | Empleado | null): string => {
    if (value == null) return '';
    const emp = typeof value === 'number'
      ? this.listEmpleado.find(e => e.IdEmpleado === value)
      : value;
    return emp ? emp.Nombre : '';
  };
   cargarNivelUsuario(): void {
      this.spinnerService.show();   
      this.nivelUsuarioService.getAllNivel_Usuario().subscribe(response => {
        if (response.Success) {
          this.listNivelUsuario = response.Data;
          this.spinnerService.hide();
      } else {
        this.spinnerService.hide();
          Swal.fire('Error', response.Message || 'Error al cargar los cargos', 'error');
      }
      });
    }
  

  nuevousuario(): void {
    this.resetForm();
    this.showForm = true;
  }

  toggleusuariosList(): void {
    this.showForm = !this.showForm;
  }

  applyFilter(): void {
    const filterValue = this.filtrousuario.toLowerCase();
    this.filteredusuarios.data = this.usuarios.filter(usuario =>
      usuario.NombreUsuario.toLowerCase().includes(filterValue) ||
      usuario.NivelDescripcion.toLowerCase().includes(filterValue) ||
      (usuario.NombreEmpleado || '').toLowerCase().includes(filterValue)
    );
  }

  private markFormTouchedAndDirty(form: NgForm): void {
    Object.values(form.controls).forEach(control => {
      control.markAsTouched();
      control.markAsDirty();
    });
  }


  onSubmit(): void {
    const empleadoValido = typeof this.usuario.IdEmpleado === 'number' &&
      this.listEmpleado.some(empleado => empleado.IdEmpleado === this.usuario.IdEmpleado);
    if (!empleadoValido && this.usuarioForm.controls['empleado']) {
      this.usuarioForm.controls['empleado'].setErrors({ empleadoInvalido: true });
    }
    if (this.usuarioForm.invalid || !empleadoValido) {
        this.markFormTouchedAndDirty(this.usuarioForm);
        return;
    }

    const consumeCupo = !!this.usuario.Activo && (
      !this.usuario.IdUsuario || !this.usuarioEditadoEstabaActivo
    );
    if (
      consumeCupo &&
      this.limiteUsuarios != null &&
      this.usuariosActivos >= this.limiteUsuarios
    ) {
      Swal.fire(
        'Límite de usuarios alcanzado',
        `La licencia permite ${this.limiteUsuarios} usuarios activos. Desactiva uno o amplía la licencia antes de continuar.`,
        'warning',
      );
      return;
    }

    if (this.usuario.IdUsuario) {
        this.usuarioService.updateUsuario(this.usuario).subscribe(
            response => {
                if (response.Success) {
                    this.cargarusuarios();
                    this.showForm = false; // Ocultar formulario al guardar
                    Notificar.exito('usuario actualizado', '');
                } else {
                    Swal.fire('Error', response.Message || 'Error al actualizar el usuario', 'error');
                }
            }
        );
    } else {
        this.usuarioService.createUsuario(this.usuario).subscribe(
            response => {
                if (response.Success) {
                    this.cargarusuarios();
                    this.showForm = false; // Ocultar formulario al guardar
                    Notificar.exito('usuario creado', '');
                } else {
                    Swal.fire('Error', response.Message || 'Error al crear el usuario', 'error');
                }
            }
        );
    }
}


onEdit(usuario: Usuario): void {
   if (!usuario.PuedeEditar) {
     return;
   }
   this.usuarioEditadoEstabaActivo = !!usuario.Activo;
   this.usuario = { ...usuario, IdEmpleado: usuario.IdEmpleado != null ? Number(usuario.IdEmpleado) : null };
  this.ultimoEmpleadoSeleccionado = this.usuario.IdEmpleado;
  this.showForm = true; // Mostrar formulario al editar
}

  // compareNivel y compareEmpleado se retiraron: esperaban objetos, pero ambos
  // selectores trabajan con identificadores. compareNivel llegaba a recibir dos
  // números, leía .IdNivel en ellos —undefined en los dos—, y devolvía true
  // para todas las opciones, de modo que el desplegable marcaba siempre la
  // primera. compareEmpleado ni siquiera estaba enlazado en la plantilla.

  onDelete(id: number): void {
    Swal.fire({
      title: '¿Estás seguro?',
      text: "No podrás revertir esto!",
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar!',
      cancelButtonText: 'No, cancelar!'
    }).then((result) => {
      if (result.isConfirmed) {
        this.usuarioService.deleteUsuario(id).subscribe(() => {
          this.cargarusuarios();
          Notificar.exito('usuario eliminado', '');
        });
      }
    });
  }

  resetForm(): void {
    this.usuario = new Usuario();
    this.usuarioEditadoEstabaActivo = false;
    this.ultimoEmpleadoSeleccionado = null;
    this.empleadosFiltrados = this.listEmpleado;
  }

  cancelar(): void {
    this.resetForm();
    this.cargarusuarios(); // Recargar usuarios y actualizar el paginador
    this.showForm = false; // Ocultar formulario al cancelar
  }

  salir(): void {
    this.dialogRef.close();
  }

}
