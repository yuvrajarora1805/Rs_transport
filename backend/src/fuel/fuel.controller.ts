import { Controller, Get, Post, Patch, Delete, Param, Body, Query, UseGuards, Req } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { FuelService } from './fuel.service';
import { CreateFuelDto } from './dto/create-fuel.dto';

@Controller('fuel')
@UseGuards(AuthGuard('jwt'))
export class FuelController {
  constructor(private readonly fuelService: FuelService) { }

  @Post()
  create(@Body() dto: CreateFuelDto) {
    return this.fuelService.create(dto);
  }

  @Get()
  findAll(
    @Req() req: any,
    @Query('truckId') truckId?: string,
    @Query('pumpId') pumpId?: string,
  ) {
    return this.fuelService.findAll(truckId, pumpId, req.user);
  }

  @Patch(':id/link-trip')
  linkTrip(@Param('id') id: string, @Body('tripId') tripId: string) {
    return this.fuelService.linkTrip(id, tripId);
  }

  @Delete(':id')
  remove(@Param('id') id: string) {
    return this.fuelService.remove(id);
  }
}

