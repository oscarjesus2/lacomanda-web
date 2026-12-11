import { Component, OnDestroy, OnInit } from '@angular/core';
import { MatDialogRef } from '@angular/material/dialog';
import { DomSanitizer, SafeResourceUrl } from '@angular/platform-browser';
import { Subject, catchError, forkJoin, of, switchMap, takeUntil, timer } from 'rxjs';
import Swal from 'sweetalert2';
import { FormatoComanda, FormatoComandaService, FORMATO_COMANDA_PREDETERMINADO } from 'src/app/services/formato-comanda.service';
import { TenantTextCatalogService } from 'src/app/services/localization/tenant-text-catalog.service';

@Component({
  selector: 'app-formato-comanda',
  templateUrl: './formato-comanda.component.html',
})
export class FormatoComandaComponent implements OnInit, OnDestroy {
  formato: FormatoComanda = { ...FORMATO_COMANDA_PREDETERMINADO };
  fuentes: string[] = [];
  verdanaDisponible = true;
  fuenteGuardadaAnterior: string | null = null;
  cargando = true;
  errorCarga = false;
  guardando = false;
  actualizando = false;
  errorPrevia = false;
  vista: SafeResourceUrl | null = null;
  private blobUrl: string | null = null;
  private readonly cambios = new Subject<FormatoComanda>();
  private readonly destruido = new Subject<void>();

  constructor(
    private readonly service: FormatoComandaService,
    private readonly sanitizer: DomSanitizer,
    private readonly dialogRef: MatDialogRef<FormatoComandaComponent>,
    private readonly texts: TenantTextCatalogService,
  ) {}

  ngOnInit(): void {
    this.cambios.pipe(
      switchMap(formato => timer(250).pipe(
        switchMap(() => this.service.vistaPrevia(formato).pipe(catchError(() => of(null)))),
      )),
      takeUntil(this.destruido),
    ).subscribe(blob => {
      this.actualizando = false;
      this.errorPrevia = !blob;
      if (!blob) { return; }
      const anterior = this.blobUrl;
      this.blobUrl = URL.createObjectURL(blob);
      this.vista = this.sanitizer.bypassSecurityTrustResourceUrl(this.blobUrl);
      if (anterior) { URL.revokeObjectURL(anterior); }
    });

    forkJoin({ formato: this.service.obtener(), fuentes: this.service.obtenerFuentes() }).pipe(takeUntil(this.destruido)).subscribe({
      next: response => {
        this.formato = { ...response.formato.Data };
        this.verdanaDisponible = response.fuentes.Data.some(fuente => fuente.toLowerCase() === 'verdana');
        this.fuentes = this.verdanaDisponible ? response.fuentes.Data : ['Verdana', ...response.fuentes.Data];
        this.fuenteGuardadaAnterior = this.fuentes.includes(this.formato.Fuente) ? null : this.formato.Fuente;
        if (this.fuenteGuardadaAnterior) {
          this.fuentes = [...this.fuentes, this.fuenteGuardadaAnterior];
        }
        this.cargando = false;
        this.cambiar();
      },
      error: () => { this.cargando = false; this.errorCarga = true; },
    });
  }

  cambiar(): void {
    this.actualizando = true;
    this.errorPrevia = false;
    this.cambios.next({ ...this.formato });
  }

  restablecer(): void { this.formato = { ...FORMATO_COMANDA_PREDETERMINADO }; this.cambiar(); }

  guardar(): void {
    this.guardando = true;
    this.service.guardar({ ...this.formato }).pipe(takeUntil(this.destruido)).subscribe({
      next: response => {
        this.formato = { ...response.Data };
        this.guardando = false;
        void Swal.fire(this.texts.get('ticketFormatSaved'), '', 'success');
      },
      error: () => { this.guardando = false; void Swal.fire(this.texts.get('ticketFormatError'), '', 'error'); },
    });
  }

  abrirPdf(): void { if (this.blobUrl) { window.open(this.blobUrl, '_blank', 'noopener'); } }
  cerrar(): void { this.dialogRef.close(); }

  ngOnDestroy(): void {
    this.destruido.next();
    this.destruido.complete();
    if (this.blobUrl) { URL.revokeObjectURL(this.blobUrl); }
  }
}
