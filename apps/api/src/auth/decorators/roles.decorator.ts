import { SetMetadata } from '@nestjs/common';
import { ADMIN_ROLE_KEY } from '../guards/roles.guard';

export const Admin = () => SetMetadata(ADMIN_ROLE_KEY, true);
