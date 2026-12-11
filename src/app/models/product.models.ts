import { ProductoAreaImpresion } from "./producto-area-impresion.models";
import { ProductoPresentacionCompra } from "./articulo.models";

export class Producto {

    public Activo: boolean;
    public NombreCompleto: string;
    public NombreFiscal?: string;
    public DescripcionCarta?: string;
    public IdProducto: number;
    public NombreCorto: string;
    public IdFamilia: number;
    public Familia?: string;
    public IdSubFamilia: number;
    public SubFamilia?: string;
    public Posicion: number;
    public PosicionReservada?: boolean;
    public Color: string;
    public IdColor: number;
    public Precio: number;
    public R: number;
    public G: number;
    public B: number;
    public Observacion: string;
    public color: string;
    public cols: number;
    public rows: number;
    public Visible: boolean;
    public EsServicio: boolean;
    public SinPrecio: boolean;
    public Stock: number;
    public IdGrupoVenta: number;
    public IdMoneda: string;
    public EsProductoBolsa: boolean;
    public Tipo: number;
    public ExclusivoParaAnfitriona: boolean;
    public PermitirParaTragoCortesia: boolean;
    public PosicionComplemento: number;
    public Qty: number;
    public FactorComplemento: number;
    public PrecioMinimo: number;
    public IdClaseCombo: number;
    public VentaIndividual: boolean = true;
    public IdImpuestoPais: string;
    public InsumoProducto: string;
    public TieneReceta: boolean;
    public IdUnidadStock: number | null;
    public IdUnidadReceta: number | null;
    public FactorReceta: number;
    public IdGrupoCompra: number | null;
    public IdAreaAlmacen: number | null;
    public IdSubAreaAlmacenDescarga: number | null;
    public DescripcionCompra: string;
    public PrecioCompra: number;
    public StockMinimo: number;
    public StockMaximo: number;
    public Inventario: boolean;
    public ControlDirectoStock: boolean;
    public TieneImagen: boolean;
    public PresentacionesCompra: ProductoPresentacionCompra[] = [];
    ProductoAreaImpresion?: ProductoAreaImpresion[];

    constructor(init?: Partial<Producto>) {
        Object.assign(this, init);
    }
}
