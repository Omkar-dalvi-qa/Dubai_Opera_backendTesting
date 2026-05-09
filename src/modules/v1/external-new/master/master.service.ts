export class MasterService {
  async getHealth() {
    return {
      module: 'master',
      status: 'ok',
    };
  }
}
