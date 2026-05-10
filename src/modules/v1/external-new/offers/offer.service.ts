export class OfferService {
  async getHealth() {
    return {
      module: 'offers',
      status: 'ok',
    };
  }
}
