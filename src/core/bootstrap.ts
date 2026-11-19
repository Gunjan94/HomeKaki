import { register as household } from '@/features/household/register';
import { register as tasks } from '@/features/tasks/register';
import { register as shopping } from '@/features/shopping/register';
import { register as rest } from '@/features/rest/register';
import { register as careElderly } from '@/features/care-elderly/register';
import { register as careChild } from '@/features/care-child/register';
import { register as carePet } from '@/features/care-pet/register';
import { register as culture } from '@/features/culture/register';
import { register as help } from '@/features/help/register';
import { register as settings } from '@/features/settings/register';
import { register as content } from '@/features/content/register';

/** One-time app bootstrap: each feature registers its contract implementations. */
export function bootstrapApp(): void {
  household();
  tasks();
  shopping();
  rest();
  careElderly();
  careChild();
  carePet();
  culture();
  help();
  settings();
  content();
}
