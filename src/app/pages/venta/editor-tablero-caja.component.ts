import { ChangeDetectorRef, Component, EventEmitter, HostListener, Input, OnChanges, Output, ViewChild } from '@angular/core';
import { MatMenuTrigger } from '@angular/material/menu';
import { firstValueFrom } from 'rxjs';
import { Color } from '../../models/color.models';
import { Espacios } from '../../models/espacios.models';
import { Producto } from '../../models/product.models';
import { ColorService } from '../../services/color.service';
import { EspaciosService } from '../../services/espacios.service';
import { ProductoService } from '../../services/product.service';
import { TenantTextCatalogService } from '../../services/localization/tenant-text-catalog.service';
import { PuntoTablero } from '../../shared/contexto-tablero.directive';
import { Notificar } from '../../shared/notificaciones';

export type FichaTablero = { mesa: Espacios; producto?: never } | { producto: Producto; mesa?: never };
export interface MovimientoTablero { ficha: FichaTablero; posicion: number; }

@Component({
  selector: 'app-editor-tablero-caja',
  templateUrl: './editor-tablero-caja.component.html'
})
export class EditorTableroCajaComponent implements OnChanges {
  @Input() contexto: string | null = null;
  @Output() movimiento = new EventEmitter<MovimientoTablero>();
  @Output() colorCambiado = new EventEmitter<{ producto: Producto; color: Color }>();
  @Output() recargar = new EventEmitter<FichaTablero>();
  @ViewChild('ancla', { read: MatMenuTrigger }) private menu: MatMenuTrigger;

  ficha?: FichaTablero;
  moviendo?: FichaTablero;
  punto: PuntoTablero = { x: 0, y: 0 };
  guardando = false;
  colores: Color[] = [];
  cargandoColores = false;

  constructor(
    private productos: ProductoService, private espacios: EspaciosService,
    private paleta: ColorService, private textos: TenantTextCatalogService,
    private cambios: ChangeDetectorRef
  ) {}

  ngOnChanges(): void {
    this.menu?.closeMenu();
    this.ficha = undefined;
    this.moviendo = undefined;
  }

  abrir(ficha: FichaTablero, punto: PuntoTablero): void {
    if (!this.contexto || this.guardando || this.moviendo) return;
    this.ficha = ficha;
    this.punto = punto;
    this.cambios.detectChanges();
    this.menu.openMenu();
  }

  iniciarMovimiento(): void {
    if (this.contexto && !this.guardando) this.moviendo = this.ficha;
  }

  @HostListener('document:keydown.escape')
  cancelar(): void { this.moviendo = undefined; }

  async mover(posicion: number): Promise<void> {
    const ficha = this.moviendo;
    if (!this.contexto || !ficha || this.guardando) return;
    this.guardando = true;
    try {
      await firstValueFrom(ficha.mesa
        ? this.espacios.moverEnTablero(ficha.mesa.IdEspacio, posicion)
        : this.productos.moverEnTablero(ficha.producto.IdProducto, posicion));
      this.movimiento.emit({ ficha, posicion });
    } catch (error) {
      this.recargar.emit(ficha);
      this.mostrarError(error);
    } finally {
      this.guardando = false;
      this.moviendo = undefined;
    }
  }

  async cargarColores(): Promise<void> {
    if (this.cargandoColores) return;
    this.cargandoColores = true;
    this.colores = [];
    try {
      const respuesta = await firstValueFrom(this.paleta.getColores());
      if (!respuesta.Success) throw new Error(respuesta.Message);
      this.colores = respuesta.Data;
    } catch (error) {
      this.mostrarError(error);
    } finally {
      this.cargandoColores = false;
    }
  }

  async cambiarColor(color: Color): Promise<void> {
    const producto = this.ficha?.producto;
    if (!this.contexto || !producto || this.guardando || color.IdColor === producto.IdColor) return;
    this.guardando = true;
    try {
      await firstValueFrom(this.productos.cambiarColorEnTablero(producto.IdProducto, color.IdColor));
      this.colorCambiado.emit({ producto, color });
    } catch (error) {
      this.mostrarError(error);
    } finally {
      this.guardando = false;
    }
  }

  private mostrarError(error: any): void {
    void Notificar.error(this.textos.get('boardEditError'), error?.error?.Message || error?.message);
  }
}
