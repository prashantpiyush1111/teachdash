package com.teachdash.notifications.api;

import org.springframework.http.HttpStatus;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

// STUB: every endpoint answers 501
@RestController
class NotificationController {

	@GetMapping("/api/notifications")
	@ResponseStatus(HttpStatus.NOT_IMPLEMENTED)
	void list() {
		// STUB
	}

	@GetMapping("/api/notifications/unread-count")
	@ResponseStatus(HttpStatus.NOT_IMPLEMENTED)
	void unreadCount() {
		// STUB
	}

	@PostMapping("/api/notifications/{id}/read")
	@ResponseStatus(HttpStatus.NOT_IMPLEMENTED)
	void markRead() {
		// STUB
	}

	@PostMapping("/api/notifications/read-all")
	@ResponseStatus(HttpStatus.NOT_IMPLEMENTED)
	void readAll() {
		// STUB
	}
}
