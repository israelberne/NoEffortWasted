import { IDataSource } from './interface';

/** 数据源注册表 */
export class DataSourceRegistry {
  private sources = new Map<string, IDataSource>();

  register(source: IDataSource): void {
    this.sources.set(source.name, source);
  }

  get(name: string): IDataSource | undefined {
    return this.sources.get(name);
  }

  getAll(): IDataSource[] {
    return Array.from(this.sources.values());
  }

  getNames(): string[] {
    return Array.from(this.sources.keys());
  }
}
