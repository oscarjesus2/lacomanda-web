import { ReporteContableImpuesto } from './reporte-contable-impuesto.interface';

export interface VentasInterface {
    IdVenta: number;
    IdCaja: number;
    Caja: string;
    TipoDocumento: string;
    Documento: string;
    Cliente: string;
    NumeroIdentificacion: string;
    ClienteCorreo?: string | null;
    FechaVenta: string;
    FechaRegistroUtc?: string | null;
    Moneda: string;
    Dscto: number;
    Total: number;
    IdTurno: number;
    EstadoDescripcion: string;
    Estado: number;
    EstadoFiscal: number;
    EstadoFiscalDescripcion: string;
    NombreArchivo: string;
    IdEstadoPago: number;
    EstadoPago: string;
    IdCanalVenta: number;
}

  export interface VentasDTO {
    IdVenta: number;            // Id de la venta
    Tipo: string;               // Tipo de documento de la venta
    Serie: string;              // Serie del documento
    NroDoc: string;    // Número del documento formateado
    Fecha: Date;                // Fecha de la venta
    Monto: number;              // Monto total de la venta
    Cliente: string;            // Nombre del cliente o beneficiario
    NumeroDoi: string;          // Número DOI (Documento de Identidad del cliente)
    NombreArchivo: string;      // Nombre del archivo generado
    FormaPago: string;          // Forma de pago utilizada
    Estado?: string;            // Estado del documento ('Generado', 'Anulado')
    IdTipoPedido: string;       // Tipo de pedido
    IdTipoDocumento: string;         // Tipo de documento de la venta
    Importe: number;                 // Importe total de la venta
    Dscto: number;                   // Descuento aplicado
    Total: number;                   // Total de la venta tras aplicar descuentos
    IdTaxista: string;               // Id del taxista, en este caso '00000'
    TipoDescuento: string;           // Tipo de descuento aplicado
    CodigoPromocional?: string;      // Códigos promocionales asociados (opcional)
    Activo: string;                  // Indica si el descuento está activo ('Si' o 'No')
    FechaReg: Date; 

  }

export interface InformeContableInterface {
    IdVenta: number;
    Fecha: string;
    Serie: string;
    TipoDocumento: string;
    Documento: string;
    Ruc: string;
    Cliente: string;
    Moneda: string;
    IdMoneda?: string;
    Dscto: number;
    OpInafecto: number;
    ValorVenta: number;
    IGV: number;
    Servicio: number;
    ICBPER: number;
    Total: number;
    TotalDocumento: number;
    DiferenciaDesglose: number;
    TotalCobrado: number;
    Propinas: number;
    DiferenciaCobro: number;
    Pagos: InformeContablePago[];
    DesgloseImpuestos: ReporteContableImpuesto[];
    EstadoDescripcion: string;
    EstadoSunat: string;
    DocRef: string;
    FechaRef: string;
    Empresa: string;
    RucEmpresa: string;
    DirecEmpresa: string;
}

export interface InformeContablePago {
    IdTipoPago: number;
    IdTarjeta?: number | null;
    Tarjeta?: string | null;
    Autorizacion?: string | null;
    FormaPago: string;
    IdMoneda: string;
    MonedaDescripcion?: string | null;
    MontoRecibido: number;
    MontoEquivalente: number;
    TipoCambio: number;
    Vuelto: number;
    Propina: number;
    NumeroOperacion?: string | null;
    IdBanco?: number | null;
    BancoDestino?: string | null;
    BancoMoneda?: string | null;
    BancoMonedaDescripcion?: string | null;
}

export interface ResultadoEnvioComprobanteCorreo {
    Correo: string;
    ArchivosAdjuntos: number;
}
export interface EstadoEnvioComprobante {
  Id: string;
  Canal: string;
  Estado: 'Procesado' | 'Agotado' | 'Reintentando' | 'Pendiente' | 'ConfiguracionPendiente';
  Intentos: number;
}
