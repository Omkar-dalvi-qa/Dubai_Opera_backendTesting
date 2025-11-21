import { Request, Response } from 'express';

import { CountryService } from './countries.service';
import { CountryPayload, UpdateCountryPayload } from './countries.types';

const countryService = new CountryService();

export class CountryController {
  async getAllCountries(req: Request, res: Response): Promise<void> {
    try {
      const {
        page = 1,
        limit,
        search,
        is_all,
        sort = 'created_at:desc',
        is_limited,
      } = req.query;

      const { countries, total } = await countryService.getAllCountries({
        page: Number(page),
        limit: Number(limit),
        search: String(search),
        is_all: Boolean(is_all),
        sort: String(sort),
        is_limited: Boolean(is_limited),
      });

      if (is_all) {
        res.success(
          countries.data,
          'Countries fetched successfully'
        )
      } else {
        res.paginated(
          countries,
          Number(page),
          Number(limit),
          Number(total),
          'Countries fetched successfully',
        );
      }
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getCountryById(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const country = await countryService.getCountryById(String(id));
      res.success(country, 'Country found successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createCountry(req: Request, res: Response): Promise<void> {
    try {
      const payload: CountryPayload = req.body;
      const country = await countryService.createCountry(payload);
      res.created(country, 'Country created successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateCountry(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const payload: UpdateCountryPayload = req.body;
      const country = await countryService.updateCountry(String(id), payload);
      res.success(country, 'Country updated successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteCountry(req: Request, res: Response): Promise<void> {
    try {
      const { id } = req.params;
      const country = await countryService.deleteCountry(String(id));
      res.success(country, 'Country deleted successfully');
    } catch (error) {
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}

