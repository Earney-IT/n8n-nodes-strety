import { descriptor as todo } from './resources/todo';
import { descriptor as goal } from './resources/goal';
import { descriptor as headline } from './resources/headline';
import { descriptor as issue } from './resources/issue';
import { descriptor as meeting } from './resources/meeting';
import { descriptor as message } from './resources/message';
import { descriptor as metric } from './resources/metric';
import { descriptor as person } from './resources/person';
import { descriptor as playbook } from './resources/playbook';
import { descriptor as playbookFolder } from './resources/playbookFolder';
import { descriptor as project } from './resources/project';
import { descriptor as team } from './resources/team';
import { ResourceDescriptor } from './types';

export const registry: ResourceDescriptor[] = [
	todo,
	goal,
	headline,
	issue,
	meeting,
	message,
	metric,
	person,
	playbook,
	playbookFolder,
	project,
	team,
];

export const enabledResources = registry;
