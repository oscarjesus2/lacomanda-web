import { Component, EventEmitter, Input, Output, ViewChild } from '@angular/core';
import { NgForm } from '@angular/forms';
import { Empleado } from 'src/app/models/empleado.models';
import { EmpleadoService } from 'src/app/services/empleado.service';
import { Notificar } from 'src/app/shared/notificaciones';
import Swal from 'sweetalert2';

@Component({
  selector: 'app-empleado-formulario',
  templateUrl: './empleado-formulario.component.html',
})
export class EmpleadoFormularioComponent {
  @Input() empleado: Empleado = new Empleado();
  @Output() guardado = new EventEmitter<Empleado>();
  @Output() cancelado = new EventEmitter<void>();
  @Output() guardandoChange = new EventEmitter<boolean>();
  @ViewChild('empleadoForm') empleadoForm: NgForm;
  guardando = false;

  constructor(private empleadoService: EmpleadoService) {}

  onSubmit(): void {
    if (this.guardando) return;
    if (this.empleadoForm.invalid) {
      Object.values(this.empleadoForm.controls).forEach(control => {
        control.markAsTouched();
        control.markAsDirty();
      });
      return;
    }

    const editando = !!this.empleado.IdEmpleado;
    this.guardando = true;
    this.guardandoChange.emit(true);
    const solicitud = editando
      ? this.empleadoService.updateEmpleado(this.empleado)
      : this.empleadoService.createEmpleado(this.empleado);
    solicitud.subscribe({
      next: response => {
        this.guardando = false;
        this.guardandoChange.emit(false);
        if (!response.Success || !response.Data?.IdEmpleado) {
          Swal.fire('Error', response.Message || 'No se pudo guardar el empleado', 'error');
          return;
        }
        Notificar.exito(editando ? 'Empleado actualizado' : 'Empleado creado', '');
        this.guardado.emit(response.Data);
      },
      error: () => { this.guardando = false; this.guardandoChange.emit(false); },
    });
  }
}
