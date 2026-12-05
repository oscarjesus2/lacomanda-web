import { Component } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import { Empleado } from 'src/app/models/empleado.models';

@Component({
  selector: 'app-empleado-formulario-dialog',
  template: `
    <div class="mant-panel">
      <button mat-icon-button class="close-button" [attr.aria-label]="'closeDialog' | tenantText" [disabled]="guardando" (click)="cerrar()">
        <mat-icon>close</mat-icon>
      </button>
      <h2>{{ 'newEmployee' | tenantText }}</h2>
      <app-empleado-formulario (guardado)="cerrar($event)" (cancelado)="cerrar()" (guardandoChange)="guardando = $event"></app-empleado-formulario>
    </div>
  `,
})
export class EmpleadoFormularioDialogComponent {
  guardando = false;
  constructor(private dialogRef: MatDialogRef<EmpleadoFormularioDialogComponent>) {}

  cerrar(empleado?: Empleado): void {
    this.dialogRef.close(empleado);
  }
}
