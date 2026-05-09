export class ContentService {
  async getHealth() {
    return {
      module: 'content',
      status: 'ok',
    };
  }
}
