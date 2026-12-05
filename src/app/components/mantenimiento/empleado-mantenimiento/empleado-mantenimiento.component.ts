import { Component, OnInit, ViewChild } from '@angular/core';
import { Empleado } from '../../../models/empleado.models';

import Swal from 'sweetalert2';
import { MatDialogRef } from '@angular/material/dialog';
import { MatTableDataSource } from '@angular/material/table';
import { MatPaginator } from '@angular/material/paginator';
import { NgxSpinnerService } from 'ngx-spinner';
import { EmpleadoService } from 'src/app/services/empleado.service';
import { Notificar } from 'src/app/shared/notificaciones';


@Component({
  selector: 'app-empleado-mantenimiento',
  templateUrl: './empleado-mantenimiento.component.html',
  styleUrls: ['./empleado-mantenimiento.component.css']
})
export class EmpleadoMantenimientoComponent implements OnInit {
  empleado: Empleado = new Empleado();
  empleados: Empleado[] = [];
  filteredEmpleados= new MatTableDataSource<Empleado>([]);
  filtroEmpleado: string = '';
  incluirTaxistas = false;
  hayTaxistas = false;
  showForm: boolean = false; // Controla la visibilidad del formulario
  displayedColumns: string[] = ['nombre','dni', 'direccion',  'telefono', 'actions'];
  
  constructor(
    private dialogRef: MatDialogRef<EmpleadoMantenimientoComponent >,
    private empleadoService: EmpleadoService,
    private spinnerService: NgxSpinnerService) {}
    @ViewChild(MatPaginator) set paginator(value: MatPaginator) {
      if (value) {
        this.filteredEmpleados.paginator = value;
      }
    }

    
  ngOnInit(): void {
    this.cargarEmpleados();

  }

  cargarEmpleados(): void {
    this.spinnerService.show(); 
    this.empleadoService.getAllEmpleados().subscribe(response => {
        if (response.Success) {
            this.empleados = response.Data;
            this.hayTaxistas = this.empleados.some(empleado => this.esTaxista(empleado));
            this.applyFilter();
        } else {
            Swal.fire('Error', response.Message || 'Error al cargar los empleados', 'error');
        }
        this.spinnerService.hide();
    });
}

  nuevoEmpleado(): void {
    this.resetForm();
    this.showForm = true;
  }

  toggleEmpleadosList(): void {
    this.showForm = !this.showForm;
  }

  applyFilter(): void {
    const filterValue = this.filtroEmpleado.trim().toLowerCase();
    this.filteredEmpleados.data = this.empleados.filter(empleado => {
      const coincideBusqueda = [empleado.Nombre, empleado.Direccion, empleado.Dni]
        .some(value => String(value ?? '').toLowerCase().includes(filterValue));
      return (this.incluirTaxistas || !this.esTaxista(empleado)) && coincideBusqueda;
    });
    this.filteredEmpleados.paginator?.firstPage();
  }

  private esTaxista(empleado: Empleado): boolean {
    return empleado.EsTaxista === true || (empleado.EsTaxista as boolean | number) === 1;
  }

  empleadoGuardado(): void {
    this.showForm = false;
    this.cargarEmpleados();
  }

  onEdit(empleado: Empleado): void {
    this.empleado = { ...empleado};
    this.showForm = true; // Mostrar formulario al editar
  }


  onDelete(id: string): void {
    Swal.fire({
      title: '¿Estás seguro?',
      text: "No podrás revertir esto!",
      icon: 'warning',
      showCancelButton: true,
      confirmButtonText: 'Sí, eliminar!',
      cancelButtonText: 'No, cancelar!'
    }).then((result) => {
      if (result.isConfirmed) {
        this.empleadoService.deleteEmpleado(id).subscribe(() => {
          this.cargarEmpleados();
          Notificar.exito('Empleado eliminado', '');
        });
      }
    });
  }

  resetForm(): void {
    this.empleado = new Empleado();
  }

  cancelar(): void {
    this.resetForm();
    this.cargarEmpleados(); // Recargar empleados y actualizar el paginador
    this.showForm = false; // Ocultar formulario al cancelar
  }

  salir(): void {
    this.dialogRef.close();
  }

}
