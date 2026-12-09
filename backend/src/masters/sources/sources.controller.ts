import { Controller, Get, Post, Patch, Delete, Body, Param, Query, Req, UseGuards, ForbiddenException } from '@nestjs/common';
import { AuthGuard } from '@nestjs/passport';
import { SourcesService } from './sources.service';
import { CreateSourceDto } from './dto/create-source.dto';

@Controller('masters/sources')
@UseGuards(AuthGuard('jwt'))
export class SourcesController {
  constructor(private readonly sourcesService: SourcesService) {}

  @Post()
  create(@Body() dto: CreateSourceDto, @Req() req: any) {
    return this.sourcesService.create(dto, req.user);
  }

  @Get()
  findAll(@Query('companyCode') companyCode?: string, @Req() req?: any) {
    return this.sourcesService.findAll(companyCode, req?.user);
  }

  @Get(':id')
  findOne(
    @Param('id') id: string,
    @Query('companyCode') companyCode?: string,
    @Query('fromDate') fromDate?: string,
    @Query('toDate') toDate?: string,
  ) {
    return this.sourcesService.findOne(id, companyCode, fromDate, toDate);
  }

  @Patch(':id')
  update(@Param('id') id: string, @Body() body: { name: string }, @Req() req: any) {
    if (req.user?.role === 'STAFF') {
      throw new ForbiddenException('Staff cannot edit booking sources');
    }
    return this.sourcesService.update(id, body.name);
  }

  @Delete(':id')
  remove(@Param('id') id: string, @Req() req: any) {
    if (req.user?.role === 'STAFF') {
      throw new ForbiddenException('Staff cannot delete booking sources');
    }
    return this.sourcesService.remove(id);
  }
}

