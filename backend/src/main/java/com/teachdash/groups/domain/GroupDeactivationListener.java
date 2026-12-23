package com.teachdash.groups.domain;

import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Component;

import com.teachdash.accounts.domain.TeacherDeactivated;
import com.teachdash.groups.persistence.GroupRepository;

/** Runs synchronously in the deactivation transaction, so a failure rolls it back; groups are not restored. */
@Component
class GroupDeactivationListener {

	private final GroupRepository groups;

	GroupDeactivationListener(GroupRepository groups) {
		this.groups = groups;
	}

	@EventListener
	void onTeacherDeactivated(TeacherDeactivated event) {
		groups.deleteByTeacher(event.teacherId());
	}
}
