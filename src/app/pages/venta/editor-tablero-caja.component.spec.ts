import { TestBed } from '@angular/core/testing';
import { CommonModule } from '@angular/common';
import { MatIconModule } from '@angular/material/icon';
import { MatMenuModule } from '@angular/material/menu';
import { OverlayContainer } from '@angular/cdk/overlay';
import { NoopAnimationsModule } from '@angular/platform-browser/animations';
import { of, Subject } from 'rxjs';
import { CanalVentaEnum } from '../../enums/enum';
import { Espacios } from '../../models/espacios.models';
import { Producto } from '../../models/product.models';
import { EditorTableroCajaComponent } from './editor-tablero-caja.component';
import { VentaComponent } from './venta.component';
import { ColorService } from '../../services/color.service';
import { EspaciosService } from '../../services/espacios.service';
import { ProductoService } from '../../services/product.service';
import { TenantTextPipe } from '../../pipes/tenant-text.pipe';
import { TenantTextCatalogService } from '../../services/localization/tenant-text-catalog.service';
import { ES_TEXTS } from '../../services/localization/tenant-texts.es';

describe('Edición del tablero de Caja', () => {
  let caja: VentaComponent;
  let editor: EditorTableroCajaComponent;
  let productos: jasmine.SpyObj<any>;
  let espacios: jasmine.SpyObj<any>;

  beforeEach(() => {
    caja = Object.create(VentaComponent.prototype);
    caja.ambienteActual = { IdAmbiente: 2 } as any;
    caja.idCanalVentaSelected = CanalVentaEnum.ESPACIO;
    caja.MostrarOcultarPanelEspacio = true;
    productos = jasmine.createSpyObj('productos', ['moverEnTablero', 'cambiarColorEnTablero']);
    espacios = jasmine.createSpyObj('espacios', ['moverEnTablero']);
    editor = new EditorTableroCajaComponent(productos, espacios, null!, null!, null!);
    editor.contexto = 'mesa/2';
  });

  it('solo habilita las mesas en Caja antes de seleccionar una y fuera de un traslado', () => {
    expect(caja.contextoEdicionTablero).toBeNull();
    caja.isAdmin = true;
    expect(caja.contextoEdicionTablero).toBe('mesa/2');
    caja.espacioSelected = new Espacios({ IdEspacio: 3 });
    expect(caja.contextoEdicionTablero).toBeNull();
    caja.espacioSelected = new Espacios();
    caja.aplicarFiltroTrasladarAEspacio = true;
    expect(caja.contextoEdicionTablero).toBeNull();
    caja.aplicarFiltroTrasladarAEspacio = false;
    caja.isModoMozo = true;
    expect(caja.contextoEdicionTablero).toBeNull();
  });

  it('mueve una mesa una sola vez, conservando su cuenta y el otro ambiente', async () => {
    const mesa = new Espacios({ IdEspacio: 4, IdAmbiente: 2, Posicion: 1, Total: 709, Numero: 8 });
    const libre = new Espacios({ IdAmbiente: 2, Posicion: 5 });
    const otra = new Espacios({ IdAmbiente: 1, Posicion: 5 });
    caja.listaEspaciosTotal = [mesa, libre, otra];
    spyOn(caja, 'MostrarEspacios_x_Ambiente').and.resolveTo();
    editor.ficha = { mesa };
    editor.iniciarMovimiento();
    const guardado = new Subject<void>();
    espacios.moverEnTablero.and.returnValue(guardado);
    editor.movimiento.subscribe(evento => caja.aplicarMovimientoTablero(evento));
    const peticion = editor.mover(5);
    await editor.mover(5);
    expect(espacios.moverEnTablero).toHaveBeenCalledOnceWith(4, 5);
    guardado.next();
    await peticion;
    expect([mesa.Posicion, libre.Posicion, otra.Posicion]).toEqual([5, 1, 5]);
    expect(mesa.Total).toBe(709);
    expect(editor.moviendo).toBeUndefined();
  });

  it('mueve y colorea solo el producto elegido en su familia y subfamilia', async () => {
    const producto = new Producto({ IdProducto: 7, IdFamilia: 1, IdSubFamilia: 3, Posicion: 1, IdColor: 1 });
    const libre = new Producto({ IdFamilia: 1, IdSubFamilia: 3, Posicion: 5 });
    const otro = new Producto({ IdProducto: 8, IdFamilia: 2, IdSubFamilia: 6, Posicion: 5, IdColor: 1 });
    caja.listProducts = [producto, libre, otro];
    caja.selectedItemSubFamilia = { IdFamilia: 1, IdSubFamilia: 3 };
    editor.contexto = 'producto/1/1/3';
    editor.ficha = { producto };
    editor.iniciarMovimiento();
    productos.moverEnTablero.and.returnValue(of(undefined));
    productos.cambiarColorEnTablero.and.returnValue(of(undefined));
    editor.movimiento.subscribe(evento => caja.aplicarMovimientoTablero(evento));
    editor.colorCambiado.subscribe(evento => caja.aplicarColorTablero(evento));
    await editor.mover(5);
    await editor.cambiarColor({ IdColor: 9, Rgb1: 10, Rgb2: 20, Rgb3: 30, Descripcion: 'Azul' });
    expect(productos.moverEnTablero).toHaveBeenCalledOnceWith(7, 5);
    expect(productos.cambiarColorEnTablero).toHaveBeenCalledOnceWith(7, 9);
    expect(caja.listProducts_x_SubFamilia).toEqual([libre, producto]);
    expect(producto.Color).toBe('rgb(10, 20, 30)');
    expect(otro.Posicion).toBe(5);
    expect(otro.IdColor).toBe(1);
  });

  it('cambiar de tablero cancela la elección de destino', async () => {
    editor.ficha = { mesa: new Espacios({ IdEspacio: 7 }) };
    editor.iniciarMovimiento();
    editor.ngOnChanges();
    await editor.mover(8);
    expect(espacios.moverEnTablero).not.toHaveBeenCalled();
  });
});

describe('Menú contextual de Caja', () => {
  it('ofrece mover en mesas y abre la paleta y guarda el color en productos', async () => {
    const color = { IdColor: 9, Rgb1: 20, Rgb2: 40, Rgb3: 80, Descripcion: 'Azul' };
    const guardar = jasmine.createSpy().and.returnValue(of(undefined));
    await TestBed.configureTestingModule({
      declarations: [EditorTableroCajaComponent, TenantTextPipe],
      imports: [CommonModule, MatIconModule, MatMenuModule, NoopAnimationsModule],
      providers: [
        { provide: EspaciosService, useValue: {} },
        { provide: ProductoService, useValue: { cambiarColorEnTablero: guardar } },
        { provide: ColorService, useValue: { getColores: () => of({ Success: true, Data: [color] }) } },
        { provide: TenantTextCatalogService, useValue: { get: key => ES_TEXTS[key] } }
      ]
    }).compileComponents();
    const fixture = TestBed.createComponent(EditorTableroCajaComponent);
    const editor = fixture.componentInstance;
    const overlay = TestBed.inject(OverlayContainer).getContainerElement();
    fixture.componentRef.setInput('contexto', 'mesa/2');
    fixture.detectChanges();
    editor.abrir({ mesa: new Espacios({ IdEspacio: 3 }) }, { x: 25, y: 30 });
    fixture.detectChanges();
    expect(overlay.textContent).toContain('Cambiar posición en el tablero');
    expect(overlay.textContent).not.toContain('Cambiar de color');
    (overlay.querySelector('button') as HTMLButtonElement).click();
    await fixture.whenStable();
    fixture.detectChanges();
    expect(fixture.nativeElement.textContent).toContain('Elige una casilla libre');

    fixture.componentRef.setInput('contexto', 'producto/1/1/3');
    fixture.detectChanges();
    const producto = new Producto({ IdProducto: 7, IdColor: 1 });
    editor.abrir({ producto }, { x: 25, y: 30 });
    fixture.detectChanges();
    const botonColor = Array.from(overlay.querySelectorAll('button')).find(b => b.textContent?.includes('Cambiar de color'));
    expect(botonColor).toBeDefined();
    botonColor!.click();
    await fixture.whenStable();
    fixture.detectChanges();
    const opcion = overlay.querySelector<HTMLButtonElement>('[role="menuitemradio"]');
    expect(opcion?.textContent).toContain('Azul');
    opcion!.click();
    await fixture.whenStable();
    expect(guardar).toHaveBeenCalledOnceWith(7, 9);
  });
});
