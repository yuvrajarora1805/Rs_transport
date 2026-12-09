import { Controller, Get, Post, Patch, Body, Param, UseGuards } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { PumpsService } from './pumps.service';
import { CreatePumpDto } from './dto/create-pump.dto';

@Controller('masters/pumps')
@UseGuards(AuthGuard('jwt'))
export class PumpsController {
  constructor(private readonly pumpsService: PumpsService) {}

  @Post()
  create(@Body() dto: CreatePumpDto) {
    return this.pumpsService.create(dto);
  }

  @Get()
  findAll() {
    return this.pumpsService.findAll();
  }

  @Get(':id')
  findOne(@Param('id') id: string) {
    return this.pumpsService.findOne(id);
  }

  @Patch(':id')
  update(
    @Param('id') id: string,
    @Body() body: { name?: string; contactNo?: string; address?: string; openingBalance?: number },
  ) {
    return this.pumpsService.update(id, body);
  }

  @Post(':id/settle')
  settlePump(
    @Param('id') id: string,
    @Body() body: { amount: number; date?: string; description?: string },
  ) {
    return this.pumpsService.settlePump(id, body);
  }
}

