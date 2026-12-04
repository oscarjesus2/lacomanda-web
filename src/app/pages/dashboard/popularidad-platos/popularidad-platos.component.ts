import { Component, OnInit, ElementRef, ViewChild, Input, OnChanges, SimpleChanges, OnDestroy } from '@angular/core';
import { NgxSpinnerService } from 'ngx-spinner';
import * as d3 from 'd3';
import Swal from 'sweetalert2';
import { VentaService } from 'src/app/services/venta.service';
import { ventadiariasemanalmensual } from 'src/app/models/ventadiariasemanalmensual.models';
import { formatDate } from '@angular/common';
import { StorageService } from 'src/app/services/storage.service';
import { DashboardEnfoqueFecha } from 'src/app/models/dashboard-filtro.models';
import { ExportarReportesOperativosService } from 'src/app/services/exportar-reportes-operativos.service';

@Component({
  selector: 'app-popularidad-platos',
  templateUrl: './popularidad-platos.component.html',
  styleUrls: ['./popularidad-platos.component.css']
})
export class PopularidadPlatosComponent implements OnInit, OnChanges, OnDestroy {
  @ViewChild('chart', { static: true }) private chartContainer: ElementRef;
  @Input() fechaInicial: Date;
  @Input() fechaFinal: Date;
  @Input() enfoque: DashboardEnfoqueFecha = 'FechaVenta';
  private svgRoot: any;
  private svg: any;
  private margin = { top: 20, right: 54, bottom: 36, left: 140 };
  private width: number;
  private height: number;
  private tooltip: any;
  private lastData: any[] = [];
  private resizeObserver?: ResizeObserver;
  private resizePending = false;
  sinDatos = false;
  cargando = false;
  exportando = false;
  private versionConsulta = 0;
  reportType: number = 5;
  constructor(private spinnerService: NgxSpinnerService, private ventaService: VentaService, private storageService: StorageService, private exportacion: ExportarReportesOperativosService) { }

  ngOnInit(): void {
    try {
          // Calcula el ancho y alto del gráfico
    this.width = this.chartContainer.nativeElement.offsetWidth - this.margin.left - this.margin.right;
    this.height = 300 - this.margin.top - this.margin.bottom;

    this.createSvg();
    this.observeResize();
    this.tooltip = d3.select('body').append('div')
      .attr('class', 'tooltip')
      .style('opacity', 0)
      .style('position', 'absolute')
      .style('background-color', 'white')
      .style('border', 'solid')
      .style('border-width', '1px')
      .style('border-radius', '5px')
      .style('padding', '10px');

      var fechaInicial = formatDate(this.fechaInicial, 'yyyyMMdd', 'en-US')
      var fechaFinal = formatDate(this.fechaFinal, 'yyyyMMdd', 'en-US')
      this.getProductosMasVendidos(this.reportType, fechaInicial, fechaFinal);
    } catch (error) {
        this.storageService.logout();
    }

  }

  ngOnChanges(changes: SimpleChanges): void {
    // Detectar cambios en las fechas y actualizar el gráfico
    if (changes.fechaInicial || changes.fechaFinal || changes.enfoque) {
      if (this.fechaInicial && this.fechaFinal) {
        
      var fechaInicial = formatDate(this.fechaInicial, 'yyyyMMdd', 'en-US')
      var fechaFinal = formatDate(this.fechaFinal, 'yyyyMMdd', 'en-US')
      this.getProductosMasVendidos(this.reportType, fechaInicial, fechaFinal); // Inicializar con datos Top 1
      }
    }
  }


  async getProductosMasVendidos(top: number, fechaInicial: string, fechaFinal: string) {
    const version = ++this.versionConsulta;
    this.cargando = true;
    this.spinnerService.show('popularidadPlatoSpinner');
    try {
      const data = await this.ventaService.getProductosMasVendidos(top, fechaInicial, fechaFinal, this.enfoque).toPromise();
      if (version !== this.versionConsulta) return;

      // Ordenar datos por cantidad de manera descendente
      data.sort((a, b) => b.Cantidad - a.Cantidad);
      this.sinDatos = !data || data.length === 0;
      this.updateChart(data);
    } finally {
      if (version === this.versionConsulta) { this.cargando = false; this.spinnerService.hide('popularidadPlatoSpinner'); }
    }
  }

  async exportarExcel(): Promise<void> {
    if (!this.lastData || this.cargando || this.exportando) return;
    const data = this.lastData, version = this.versionConsulta;
    this.exportando = true;
    try { await this.exportacion.operativo('popularidad', formatDate(this.fechaInicial, 'yyyy-MM-dd', 'en-US'), formatDate(this.fechaFinal, 'yyyy-MM-dd', 'en-US'), this.enfoque, data, this.reportType, () => this.versionConsulta === version && !this.cargando); }
    finally { this.exportando = false; }
  }

  onReportTypeChange(event: any): void {
     this.reportType = +event.target.value;
    var fechaInicial = formatDate(this.fechaInicial, 'yyyyMMdd', 'en-US')
    var fechaFinal = formatDate(this.fechaFinal, 'yyyyMMdd', 'en-US')
    this.getProductosMasVendidos(this.reportType, fechaInicial, fechaFinal);
  }

  private createSvg(): void {
    this.svgRoot = d3.select(this.chartContainer.nativeElement)
      .append('svg')
      .attr('width', this.width + this.margin.left + this.margin.right)
      .attr('height', this.height + this.margin.top + this.margin.bottom);

    this.svg = this.svgRoot
      .append('g')
      .attr('transform', `translate(${this.margin.left},${this.margin.top})`);

    this.svg.append('g')
      .attr('class', 'x-axis');

    this.svg.append('g')
      .attr('class', 'y-axis');
  }

  /** Redibuja las barras al cambiar el ancho (columna completa ↔ media).
   *  El alto es fijo (300), así que solo recalculamos el ancho. */
  private observeResize(): void {
    if (typeof ResizeObserver === 'undefined') { return; }
    this.resizeObserver = new ResizeObserver(() => {
      if (this.resizePending) { return; }
      this.resizePending = true;
      requestAnimationFrame(() => {
        this.resizePending = false;
        this.onResize();
      });
    });
    this.resizeObserver.observe(this.chartContainer.nativeElement);
  }

  private onResize(): void {
    const w = this.chartContainer.nativeElement.clientWidth - this.margin.left - this.margin.right;
    if (w <= 0 || w === this.width) { return; }
    this.width = w;
    this.svgRoot.attr('width', this.width + this.margin.left + this.margin.right);
    if (this.lastData?.length) { this.updateChart(this.lastData); }
  }

  ngOnDestroy(): void {
    this.resizeObserver?.disconnect();
    if (this.tooltip) { this.tooltip.remove(); }
  }

  get totalUnidades(): number {
    return this.lastData.reduce((total, item) => total + item.Cantidad, 0);
  }

  get productoLider(): string {
    return this.lastData[0]?.Producto ?? '';
  }

  private updateChart(data: any[]): void {
    this.lastData = data;
    const x = d3.scaleLinear()
      .domain([0, d3.max(data, d => d.Cantidad) || 100])
      .range([0, this.width]);

    const y = d3.scaleBand()
      .domain(data.map(d => d.Producto))
      .range([0, this.height])
      .padding(0.1);

    // Actualizar ejes X e Y
    this.svg.select('.x-axis')
      .attr('transform', `translate(0,${this.height})`)
      .call(d3.axisBottom(x).ticks(5).tickFormat(d3.format('d')));

    this.svg.select('.y-axis')
      .call(d3.axisLeft(y));
    this.svg.selectAll('.chart-grid').remove();
    this.svg.insert('g', ':first-child')
      .attr('class', 'chart-grid')
      .call(d3.axisBottom(x).ticks(5).tickSize(this.height).tickFormat(() => ''));
    // Seleccionar todas las barras actuales y unirlas con los nuevos datos
    const bars = this.svg.selectAll('.bar')
      .data(data);

    // Eliminar barras que no estén en los nuevos datos
    bars.exit().remove();

    // Actualizar barras existentes
    bars.attr('class', 'bar')
      .transition()
      .duration(300)
      .attr('y', d => y(d.Producto))
      .attr('width', d => x(d.Cantidad))
      .attr('height', y.bandwidth())
      .attr('rx', 5)
      .attr('fill', '#bf360c');

    // Agregar nuevas barras
    bars.enter().append('rect')
      .attr('class', 'bar')
      .attr('y', d => y(d.Producto))
      .attr('width', d => x(d.Cantidad))
      .attr('height', y.bandwidth())
      .attr('rx', 5)
      .attr('fill', '#bf360c')
      .on('mouseover', (event, d) => {
        this.tooltip.transition()
          .duration(200)
          .style('opacity', .9);
        this.tooltip.html(`Total Venta S/. ${d.Total}`)
          .style('left', `${event.pageX}px`)
          .style('top', `${event.pageY - 28}px`);
      })
      .on('mouseout', () => {
        this.tooltip.transition()
          .duration(500)
          .style('opacity', 0);
      });

    const labels = this.svg.selectAll('.bar-value').data(data);
    labels.exit().remove();
    labels.enter().append('text')
      .attr('class', 'bar-value')
      .merge(labels)
      .attr('x', d => x(d.Cantidad) + 7)
      .attr('y', d => (y(d.Producto) ?? 0) + y.bandwidth() / 2)
      .attr('dy', '.35em')
      .attr('fill', '#5f5049')
      .style('font-size', '11px')
      .style('font-weight', '700')
      .text(d => d.Cantidad);
  }
}
