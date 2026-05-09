export class OrganiserService {
  async getHealth() {
    return {
      module: 'organisers',
      status: 'ok',
    };
  }
}
