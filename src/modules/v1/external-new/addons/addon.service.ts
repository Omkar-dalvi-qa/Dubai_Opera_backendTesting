export class AddonService {
  async getHealth() {
    return {
      module: 'addons',
      status: 'ok',
    };
  }
}
