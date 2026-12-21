package com.teachdash.enrolment.api;

import static org.hamcrest.Matchers.contains;
import static org.hamcrest.Matchers.equalTo;
import static org.hamcrest.Matchers.hasKey;
import static org.hamcrest.Matchers.hasSize;
import static org.hamcrest.Matchers.not;
import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertFalse;

import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;

import io.restassured.response.Response;

import com.teachdash.support.ApiTest;
import com.teachdash.support.TestClient;

class StudentListTest extends ApiTest {

	private static final String STUDENTS = "/api/teacher/students";
	private static final String PASSWORD_LINKS = "/api/password-links";

	private static String listItem(UUID student, String field) {
		return "items.find { it.id == '" + student + "' }." + field;
	}

	private Response patchLanguage(TestClient teacher, UUID student) {
		return teacher.patch(STUDENTS + "/" + student, Map.of("nativeLanguage", "de"));
	}

	private Response useLink(String token, String password) {
		return newClient().post(PASSWORD_LINKS, Map.of("token", token, "password", password));
	}

	private String passwordHash(UUID user) {
		return jdbc.sql("select password_hash from users where id = :id")
				.param("id", user)
				.query(String.class)
				.single();
	}

	@Test
	@DisplayName("[student-enrolment/R2-S1] List shows only own students")
	void listShowsOnlyOwnStudents() {
		// given teacher A with students S1 and S2, and teacher B with student S3
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		UUID s1 = createUser("STUDENT", "Bella", "bella@example.com", "student-pass-1", true);
		UUID s2 = createUser("STUDENT", "Anna", "anna@example.com", "student-pass-1", true);
		UUID s3 = createUser("STUDENT", "Aaron", "aaron@example.com", "student-pass-1", true);
		assignStudent(teacherA, s1);
		assignStudent(teacherA, s2);
		assignStudent(teacherB, s3);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A lists students
		var response = teacher.get(STUDENTS);

		// then items contain S1 and S2 only, ordered by name, each with id, name, email and time zone
		response.then().statusCode(200)
				.body("items.id", contains(s2.toString(), s1.toString()))
				.body("items.name", contains("Anna", "Bella"))
				.body("items.email", contains("anna@example.com", "bella@example.com"))
				.body("items.timeZone", contains("UTC", "UTC"));
		// and total is 2
		response.then().body("total", equalTo(2));
	}

	@Test
	@DisplayName("[student-enrolment/R2-S2] Another teacher's student is not found")
	void anotherTeachersStudentIsNotFound() {
		// given a student assigned only to teacher B
		createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		UUID student = createUser("STUDENT", "Student", "student@example.com", "student-pass-1", true);
		assignStudent(teacherB, student);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A requests that student's details, and then the details of an id with no account
		var foreign = teacher.get(STUDENTS + "/" + student);
		var unknown = teacher.get(STUDENTS + "/" + UUID.randomUUID());

		// then both responses are 404 with code NOT_FOUND
		foreign.then().statusCode(404).body("code", equalTo("NOT_FOUND"));
		unknown.then().statusCode(404).body("code", equalTo("NOT_FOUND"));
	}

	@Test
	@DisplayName("[student-enrolment/R2-S3] Student cannot call teacher endpoints")
	void studentCannotCallTeacherEndpoints() {
		// given a logged-in student
		createStudent("student@example.com", "student-pass-1");
		TestClient student = loggedInAs("student@example.com");

		// when the student calls the teacher endpoint that lists students
		var response = student.get(STUDENTS);

		// then the response is 403
		response.then().statusCode(403);
	}

	@Test
	@DisplayName("[student-enrolment/R2-S4] Teacher reads own student's details")
	void teacherReadsOwnStudentsDetails() {
		// given a student assigned to teacher A
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID student = createUser("STUDENT", "Student", "student@example.com", "student-pass-1", true);
		assignStudent(teacherA, student);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A requests that student's details
		var response = teacher.get(STUDENTS + "/" + student);

		// then the response is 200 with the student's id, name, email and time zone
		response.then().statusCode(200)
				.body("id", equalTo(student.toString()))
				.body("name", equalTo("Student"))
				.body("email", equalTo("student@example.com"))
				.body("timeZone", equalTo("UTC"));
	}

	@Test
	@DisplayName("[student-enrolment/R2-S5] Admin cannot call teacher endpoints")
	void adminCannotCallTeacherEndpoints() {
		// given a logged-in admin
		TestClient admin = loggedInAdmin();

		// when the admin calls the teacher endpoint that lists students
		var response = admin.get(STUDENTS);

		// then the response is 403
		response.then().statusCode(403);
	}

	@Test
	@DisplayName("[student-enrolment/R2-S6] Malformed id is not found")
	void malformedIdIsNotFound() {
		// given a logged-in teacher
		createTeacher("teacher@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("teacher@example.com");

		// when the teacher requests the details of the id "not-a-uuid"
		var response = teacher.get(STUDENTS + "/not-a-uuid");

		// then the response is 404 with code NOT_FOUND
		response.then().statusCode(404).body("code", equalTo("NOT_FOUND"));
	}

	@Test
	@DisplayName("[student-enrolment/R2-S7] Students and admins cannot register or read details")
	void studentsAndAdminsCannotRegisterOrReadDetails() {
		// given a logged-in student and a logged-in admin
		UUID teacherId = createTeacher("teacher@example.com", "teacher-pass-1");
		UUID other = createUser("STUDENT", "Other", "other@example.com", "student-pass-1", true);
		assignStudent(teacherId, other);
		createStudent("student@example.com", "student-pass-1");
		TestClient student = loggedInAs("student@example.com");
		TestClient admin = loggedInAdmin();
		long usersBefore = jdbc.sql("select count(*) from users").query(Long.class).single();
		Map<String, String> body = Map.of("name", "Nina", "email", "nina@example.com", "timeZone", "UTC",
				"nativeLanguage", "en");

		// when each registers a student and requests a student's details
		var studentRegisters = student.post(STUDENTS, body);
		var studentReads = student.get(STUDENTS + "/" + other);
		var adminRegisters = admin.post(STUDENTS, body);
		var adminReads = admin.get(STUDENTS + "/" + other);

		// then all responses are 403
		studentRegisters.then().statusCode(403);
		studentReads.then().statusCode(403);
		adminRegisters.then().statusCode(403);
		adminReads.then().statusCode(403);
		// and no account is created
		assertEquals(usersBefore, jdbc.sql("select count(*) from users").query(Long.class).single());
	}

	@Test
	@DisplayName("[student-enrolment/R2-S8] Teacher endpoints require a session")
	void teacherEndpointsRequireASession() {
		// given no session
		TestClient anonymous = newClient();

		// when a client calls the teacher endpoints that list students and read details
		var list = anonymous.get(STUDENTS);
		var details = anonymous.get(STUDENTS + "/" + UUID.randomUUID());

		// then both responses are 401 with code UNAUTHENTICATED
		list.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
		details.then().statusCode(401).body("code", equalTo("UNAUTHENTICATED"));
	}

	@Test
	@DisplayName("[student-enrolment/R2-S9] Name order ignores case and follows the alphabet")
	void nameOrderIgnoresCaseAndFollowsTheAlphabet() {
		// given a teacher with students "Boris", "anna", "Ёлка", "Анна" and "яна"
		UUID teacher = createTeacher("a@example.com", "teacher-pass-1");
		UUID boris = createUser("STUDENT", "Boris", "boris@example.com", "student-pass-1", true);
		UUID anna = createUser("STUDENT", "anna", "anna@example.com", "student-pass-1", true);
		UUID elka = createUser("STUDENT", "Ёлка", "elka@example.com", "student-pass-1", true);
		UUID annaCyrillic = createUser("STUDENT", "Анна", "anna-ru@example.com", "student-pass-1", true);
		UUID yana = createUser("STUDENT", "яна", "yana@example.com", "student-pass-1", true);
		assignStudent(teacher, boris);
		assignStudent(teacher, anna);
		assignStudent(teacher, elka);
		assignStudent(teacher, annaCyrillic);
		assignStudent(teacher, yana);
		TestClient client = loggedInAs("a@example.com");

		// when the teacher lists students
		var response = client.get(STUDENTS);

		// then the order of items is "anna", "Boris", "Анна", "Ёлка", "яна"
		response.then().statusCode(200)
				.body("items.name", contains("anna", "Boris", "Анна", "Ёлка", "яна"));
	}

	@Test
	@DisplayName("[student-enrolment/R2-S10] A teacher searches their students by name or email")
	void aTeacherSearchesTheirStudentsByNameOrEmail() {
		// given teacher A with the students "Анна Петрова" (anna@example.com), "Boris Smith" (petrov.b@example.com) and "Clara Jones" (clara@example.com)
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		assignStudent(teacherA, createUser("STUDENT", "Анна Петрова", "anna@example.com", "student-pass-1", true));
		assignStudent(teacherA, createUser("STUDENT", "Boris Smith", "petrov.b@example.com", "student-pass-1", true));
		assignStudent(teacherA, createUser("STUDENT", "Clara Jones", "clara@example.com", "student-pass-1", true));
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A lists students with q "ПЕТР", and then with q "petrov.b@"
		var byName = teacher.getWithQuery(STUDENTS, "q", "ПЕТР");
		var byEmail = teacher.getWithQuery(STUDENTS, "q", "petrov.b@");

		// then the first response holds "Анна Петрова" only and total 1
		byName.then().statusCode(200)
				.body("items.name", contains("Анна Петрова"))
				.body("total", equalTo(1));
		// and the second holds "Boris Smith" only and total 1
		byEmail.then().statusCode(200)
				.body("items.name", contains("Boris Smith"))
				.body("total", equalTo(1));
	}

	@Test
	@DisplayName("[student-enrolment/R2-S11] Search and paging never return another teacher's students")
	void searchAndPagingNeverReturnAnotherTeachersStudents() {
		// given teacher A with the students "Anna 1", "Anna 2" and "Anna 3", and teacher B with the students "Anna B" and "Анна"
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		for (int i = 1; i <= 3; i++) {
			assignStudent(teacherA,
					createUser("STUDENT", "Anna " + i, "anna" + i + "@example.com", "student-pass-1", true));
		}
		assignStudent(teacherB, createUser("STUDENT", "Anna B", "annab@example.com", "student-pass-1", true));
		assignStudent(teacherB, createUser("STUDENT", "Анна", "anna-ru@example.com", "student-pass-1", true));
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A lists students with q "anna", size 2 and page 0, then page 1, and then with no q
		var first = teacher.getWithQuery(STUDENTS, "q", "anna", "size", "2", "page", "0");
		var second = teacher.getWithQuery(STUDENTS, "q", "anna", "size", "2", "page", "1");
		var third = teacher.get(STUDENTS);

		// then the first two responses hold two and one items, all assigned to teacher A, with total 3
		first.then().statusCode(200).body("items", hasSize(2)).body("total", equalTo(3));
		second.then().statusCode(200).body("items", hasSize(1)).body("total", equalTo(3));
		List<String> names = new ArrayList<>(first.path("items.name"));
		names.addAll(second.path("items.name"));
		assertEquals(List.of("Anna 1", "Anna 2", "Anna 3"), names);
		// and the third has total 3, so no student of teacher B is returned or counted
		third.then().statusCode(200).body("items", hasSize(3)).body("total", equalTo(3));
	}

	@Test
	@DisplayName("[student-enrolment/R2-S12] Name order holds across pages")
	void nameOrderHoldsAcrossPages() {
		// given teacher A with the students "Boris", "anna", "Ёлка", "Анна" and "яна"
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		int n = 0;
		for (String name : List.of("Boris", "anna", "Ёлка", "Анна", "яна")) {
			assignStudent(teacherA, createUser("STUDENT", name, "s" + (n++) + "@example.com", "student-pass-1", true));
		}
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A lists students with size 2 and page 0, 1 and 2
		var page0 = teacher.getWithQuery(STUDENTS, "size", "2", "page", "0");
		var page1 = teacher.getWithQuery(STUDENTS, "size", "2", "page", "1");
		var page2 = teacher.getWithQuery(STUDENTS, "size", "2", "page", "2");

		// then the pages hold "anna" and "Boris", then "Анна" and "Ёлка", then "яна", with total 5 each time
		page0.then().statusCode(200).body("items.name", contains("anna", "Boris")).body("total", equalTo(5));
		page1.then().statusCode(200).body("items.name", contains("Анна", "Ёлка")).body("total", equalTo(5));
		page2.then().statusCode(200).body("items.name", contains("яна")).body("total", equalTo(5));
	}

	@Test
	@DisplayName("[student-enrolment/R2-S13] The admin's list of one teacher's students is not paged")
	void theAdminsListOfOneTeachersStudentsIsNotPaged() {
		// given a logged-in admin and a teacher with 25 students
		UUID teacher = createTeacher("a@example.com", "teacher-pass-1");
		List<String> expected = new ArrayList<>();
		for (int i = 10; i < 35; i++) {
			String name = "Student " + i;
			assignStudent(teacher, createUser("STUDENT", name, "s" + i + "@example.com", "student-pass-1", true));
			expected.add(name);
		}
		TestClient admin = loggedInAdmin();

		// when the admin lists that teacher's students
		var response = admin.get("/api/admin/teachers/" + teacher + "/students");

		// then the response is 200 with a JSON array of all 25 students in name order
		response.then().statusCode(200)
				.body("$", hasSize(25))
				.body("name", contains(expected.toArray()));
	}

	@Test
	@DisplayName("[student-enrolment/R2-S14] A student registered by the teacher has no password")
	void aStudentRegisteredByTheTeacherHasNoPassword() {
		// given a teacher A who registers a student with a new email
		createTeacher("a@example.com", "teacher-pass-1");
		TestClient teacher = loggedInAs("a@example.com");
		var registered = teacher.post(STUDENTS, Map.of("name", "Anna", "email", "anna@example.com",
				"timeZone", "Europe/Berlin", "nativeLanguage", "fr"));
		registered.then().statusCode(201);
		UUID student = UUID.fromString(registered.path("id"));

		// when teacher A lists students, requests the student's details, and changes the student's native language
		var list = teacher.get(STUDENTS);
		var details = teacher.get(STUDENTS + "/" + student);
		var patch = patchLanguage(teacher, student);

		// then the list item, the details and the PATCH answer are 200 and each has hasPassword false
		list.then().statusCode(200).body(listItem(student, "hasPassword"), equalTo(false));
		details.then().statusCode(200).body("hasPassword", equalTo(false));
		patch.then().statusCode(200).body("hasPassword", equalTo(false));
		// and the other fields are as before
		list.then().body(listItem(student, "name"), equalTo("Anna"))
				.body(listItem(student, "email"), equalTo("anna@example.com"))
				.body(listItem(student, "timeZone"), equalTo("Europe/Berlin"))
				.body(listItem(student, "active"), equalTo(true));
		details.then().body("name", equalTo("Anna")).body("email", equalTo("anna@example.com"))
				.body("timeZone", equalTo("Europe/Berlin")).body("active", equalTo(true))
				.body("nativeLanguage", equalTo("fr"));
		patch.then().body("id", equalTo(student.toString())).body("name", equalTo("Anna"))
				.body("email", equalTo("anna@example.com")).body("timeZone", equalTo("Europe/Berlin"))
				.body("active", equalTo(true)).body("nativeLanguage", equalTo("de"));
	}

	@Test
	@DisplayName("[student-enrolment/R2-S15] The flag turns true when the student sets the password")
	void theFlagTurnsTrueWhenTheStudentSetsThePassword() {
		// given a student registered by teacher A, with an unused link
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID student = createUser("STUDENT", "Anna", "anna@example.com", null, true);
		assignStudent(teacherA, student);
		String token = createToken(student, "SET_PASSWORD", false, teacherA);
		TestClient teacher = loggedInAs("a@example.com");

		// when the link is used to set the password "student-pass-1", and teacher A then lists students, requests the details and changes the native language
		var link = useLink(token, "student-pass-1");
		var list = teacher.get(STUDENTS);
		var details = teacher.get(STUDENTS + "/" + student);
		var patch = patchLanguage(teacher, student);

		// then the link response is 200
		link.then().statusCode(200);
		// and the list item, the details and the PATCH answer each have hasPassword true
		list.then().statusCode(200).body(listItem(student, "hasPassword"), equalTo(true));
		details.then().statusCode(200).body("hasPassword", equalTo(true));
		patch.then().statusCode(200).body("hasPassword", equalTo(true));
	}

	@Test
	@DisplayName("[student-enrolment/R2-S16] A passwordless student assigned through registration shows false")
	void aPasswordlessStudentAssignedThroughRegistrationShowsFalse() {
		// given a student without a password and with no teacher (registered with teacher B, then removed), and teacher A
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		createTeacher("a@example.com", "teacher-pass-1");
		UUID student = createUser("STUDENT", "Anna", "anna@example.com", null, true);
		assignStudent(teacherB, student);
		loggedInAs("b@example.com").delete(STUDENTS + "/" + student).then().statusCode(204);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A registers a student with that student's email and then lists students and requests the details
		var registration = teacher.post(STUDENTS, Map.of("name", "Anna", "email", "anna@example.com",
				"timeZone", "UTC", "nativeLanguage", "en"));
		var list = teacher.get(STUDENTS);
		var details = teacher.get(STUDENTS + "/" + student);

		// then the registration response is 201
		registration.then().statusCode(201);
		// and the list item and the details have hasPassword false
		list.then().statusCode(200).body("items", hasSize(1))
				.body(listItem(student, "hasPassword"), equalTo(false));
		details.then().statusCode(200).body("hasPassword", equalTo(false));
	}

	@Test
	@DisplayName("[student-enrolment/R2-S17] A reset link does not clear the flag")
	void aResetLinkDoesNotClearTheFlag() {
		// given a student with a password, assigned to teacher A
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID student = createStudent("student@example.com", "student-pass-1");
		assignStudent(teacherA, student);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A requests a reset link for the student and then lists students and requests the details
		var issued = teacher.post(STUDENTS + "/" + student + "/reset-link");
		var list = teacher.get(STUDENTS);
		var details = teacher.get(STUDENTS + "/" + student);
		String token = issued.statusCode() == 201 ? tokenFrom(issued.path("link")) : "missing-token";
		var used = useLink(token, "new-password-1");
		var afterUse = teacher.get(STUDENTS + "/" + student);

		// then the reset-link response is 201
		issued.then().statusCode(201);
		// and the list item and the details have hasPassword true
		list.then().statusCode(200).body(listItem(student, "hasPassword"), equalTo(true));
		details.then().statusCode(200).body("hasPassword", equalTo(true));
		// and after the link is used to set a new password the details still have true
		used.then().statusCode(200);
		afterUse.then().statusCode(200).body("hasPassword", equalTo(true));
	}

	@Test
	@DisplayName("[student-enrolment/R2-S18] A deactivated student shows the real value")
	void aDeactivatedStudentShowsTheRealValue() {
		// given teacher A with two students, one with a password and one without, both deactivated
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID withPassword = createStudent("with@example.com", "student-pass-1");
		UUID withoutPassword = createUser("STUDENT", "Student", "without@example.com", null, true);
		assignStudent(teacherA, withPassword);
		assignStudent(teacherA, withoutPassword);
		jdbc.sql("update users set active = false where id in (:a, :b)")
				.param("a", withPassword)
				.param("b", withoutPassword)
				.update();
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A lists students and requests each student's details
		var list = teacher.get(STUDENTS);
		var detailsWith = teacher.get(STUDENTS + "/" + withPassword);
		var detailsWithout = teacher.get(STUDENTS + "/" + withoutPassword);

		// then both items have active false, and hasPassword is true for the first and false for the second, in the list and in the details
		list.then().statusCode(200)
				.body(listItem(withPassword, "active"), equalTo(false))
				.body(listItem(withoutPassword, "active"), equalTo(false))
				.body(listItem(withPassword, "hasPassword"), equalTo(true))
				.body(listItem(withoutPassword, "hasPassword"), equalTo(false));
		detailsWith.then().statusCode(200).body("active", equalTo(false)).body("hasPassword", equalTo(true));
		detailsWithout.then().statusCode(200).body("active", equalTo(false)).body("hasPassword", equalTo(false));
	}

	@Test
	@DisplayName("[student-enrolment/R2-S19] No response carries the hash")
	void noResponseCarriesTheHash() {
		// given a student with a password and a student without one, both assigned to teacher A
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID withPassword = createStudent("with@example.com", "student-pass-1");
		UUID withoutPassword = createUser("STUDENT", "Student", "without@example.com", null, true);
		assignStudent(teacherA, withPassword);
		assignStudent(teacherA, withoutPassword);
		String hash = passwordHash(withPassword);
		TestClient teacher = loggedInAs("a@example.com");

		// when teacher A lists students, requests each student's details and changes each student's native language
		var list = teacher.get(STUDENTS);
		var detailsWith = teacher.get(STUDENTS + "/" + withPassword);
		var detailsWithout = teacher.get(STUDENTS + "/" + withoutPassword);
		var patchWith = patchLanguage(teacher, withPassword);
		var patchWithout = patchLanguage(teacher, withoutPassword);

		// then no response body has a passwordHash property, and no body contains the password_hash value
		for (Response response : List.of(list, detailsWith, detailsWithout, patchWith, patchWithout)) {
			response.then().statusCode(200);
			assertFalse(response.asString().contains("passwordHash"), response.asString());
			assertFalse(response.asString().contains(hash), response.asString());
		}
		// and each answer has hasPassword true for the student with a password and false for the other
		list.then().body(listItem(withPassword, "hasPassword"), equalTo(true))
				.body(listItem(withoutPassword, "hasPassword"), equalTo(false));
		detailsWith.then().body("hasPassword", equalTo(true));
		detailsWithout.then().body("hasPassword", equalTo(false));
		patchWith.then().body("hasPassword", equalTo(true));
		patchWithout.then().body("hasPassword", equalTo(false));
	}

	@Test
	@DisplayName("[student-enrolment/R2-S21] Another teacher cannot read or change the flag")
	void anotherTeacherCannotReadOrChangeTheFlag() {
		// given a student without a password assigned only to teacher A, and teacher B with another student who has a password
		UUID teacherA = createTeacher("a@example.com", "teacher-pass-1");
		UUID teacherB = createTeacher("b@example.com", "teacher-pass-1");
		UUID student = createUser("STUDENT", "Anna", "anna@example.com", null, true);
		UUID bStudent = createStudent("bs@example.com", "student-pass-1");
		assignStudent(teacherA, student);
		assignStudent(teacherB, bStudent);
		TestClient teacher = loggedInAs("b@example.com");

		// when teacher B lists students, requests the student's details and changes the student's native language
		var list = teacher.get(STUDENTS);
		var details = teacher.get(STUDENTS + "/" + student);
		var patch = patchLanguage(teacher, student);

		// then the list holds teacher B's student only, with its own hasPassword true
		list.then().statusCode(200).body("items.id", contains(bStudent.toString()))
				.body(listItem(bStudent, "hasPassword"), equalTo(true));
		// and the details and the PATCH responses are 404 with code NOT_FOUND, and the 404 bodies have no hasPassword property
		details.then().statusCode(404).body("code", equalTo("NOT_FOUND")).body("$", not(hasKey("hasPassword")));
		patch.then().statusCode(404).body("code", equalTo("NOT_FOUND")).body("$", not(hasKey("hasPassword")));
	}
}
