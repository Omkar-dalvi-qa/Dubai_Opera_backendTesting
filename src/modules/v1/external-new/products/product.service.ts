export class ProductService {
  async getHealth() {
    return {
      module: 'products',
      status: 'ok',
    };
  }
}
