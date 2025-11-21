import { Request, Response } from 'express';

import { CountryService } from './countries.service';
import { CreateCountryPayload, UpdateCountryPayload } from './countries.types';

const countryService = new CountryService();

export class CountryController {
  async getAllCountries(req: Request, res: Response): Promise<void> {
    const { is_all, page, limit } = req.query
    try {
      const { countries, total } = await countryService.getAllCountries(req.query);

      const isAll = String(is_all) === "true";
      if (isAll) {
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
      console.log("getAllCountries error:", error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async getCountryById(req: Request, res: Response) {
    const { id } = req.params;
    try {
      const country = await countryService.getCountryById(String(id));
      res.success(country, 'Country found successfully');
    } catch (error) {
      console.log("getCountryById error:", error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async createCountry(req: Request, res: Response) {
    try {
      const countryData: CreateCountryPayload = req.body;
      const country = await countryService.createCountry(countryData);
      res.created(country, 'Country created successfully');
    } catch (error) {
      console.log("createCountry error:", error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async updateCountry(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const countryData: UpdateCountryPayload = req.body;
      const country = await countryService.updateCountry(String(id), countryData);
      res.success(country, 'Country updated successfully');
    } catch (error) {
      console.log("updateCountry error:", error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }

  async deleteCountry(req: Request, res: Response) {
    try {
      const { id } = req.params;
      const country = await countryService.deleteCountry(String(id));
      res.success(country, 'Country deleted successfully');
    } catch (error) {
      console.log("deleteCountry error:", error);
      res.fail((error as Error).message || 'Internal server error');
    }
  }
}

