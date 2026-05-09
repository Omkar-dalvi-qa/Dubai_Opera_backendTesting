export class SeatLayoutService {
  async getHealth() {
    return {
      module: 'seat-layout',
      status: 'ok',
    };
  }
}
