export class SearchService {
  async getHealth() {
    return {
      module: 'search',
      status: 'ok',
    };
  }
}
