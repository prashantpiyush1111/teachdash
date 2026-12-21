package com.teachdash.accounts.domain;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertNotNull;
import static org.junit.jupiter.api.Assertions.assertNull;
import static org.junit.jupiter.api.Assertions.assertTrue;

import java.util.Map;

import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.boot.context.properties.EnableConfigurationProperties;
import org.springframework.boot.test.context.runner.ApplicationContextRunner;
import org.springframework.context.annotation.Configuration;
import org.springframework.core.env.MapPropertySource;

/** accounts R17-S2 to R17-S5 and R17-S7 to R17-S12: the binding of the delivery mode and the start-up guard, no database. */
class MailDeliveryGuardTest {

	@Configuration(proxyBeanMethods = false)
	@EnableConfigurationProperties(MailDeliveryProperties.class)
	static class Config {
	}

	private final ApplicationContextRunner runner = new ApplicationContextRunner()
			.withUserConfiguration(Config.class, MailDeliveryGuard.class);

	private static String causes(Throwable failure) {
		StringBuilder messages = new StringBuilder();
		for (Throwable t = failure; t != null; t = t.getCause()) {
			messages.append(t.getMessage()).append('\n');
		}
		return messages.toString();
	}

	@Test
	@DisplayName("[accounts/R17-S2] The default mode is smtp")
	void theDefaultModeIsSmtp() {
		// given a configuration with no teachdash.mail.delivery value
		// when the delivery properties are bound
		runner.withPropertyValues("APP_BASE_URL=https://teachdash.example").run(context -> {
			assertNull(context.getStartupFailure());

			// then the mode is smtp
			assertEquals(MailDelivery.SMTP, context.getBean(MailDeliveryProperties.class).delivery());
		});
	}

	@Test
	@DisplayName("[accounts/R17-S3] Response mode with an https base URL stops start-up")
	void responseModeWithAnHttpsBaseUrlStopsStartUp() {
		// given teachdash.mail.delivery=response
		var response = runner.withPropertyValues("teachdash.mail.delivery=response");

		// when the application starts with an https base URL and, in turn, the same in other case with a leading space
		response.withPropertyValues("APP_BASE_URL=https://teachdash.example").run(context -> {
			// then the start fails with a message that names teachdash.mail.delivery and APP_BASE_URL
			assertNotNull(context.getStartupFailure());
			String messages = causes(context.getStartupFailure());
			assertTrue(messages.contains("teachdash.mail.delivery"), messages);
			assertTrue(messages.contains("APP_BASE_URL"), messages);
		});
		response.withInitializer(context -> context.getEnvironment().getPropertySources()
				.addFirst(new MapPropertySource("untrimmed", Map.of("APP_BASE_URL", " HTTPS://teachdash.example"))))
				.run(context -> {
					// and the second start fails with the same names
					assertNotNull(context.getStartupFailure());
					String messages = causes(context.getStartupFailure());
					assertTrue(messages.contains("teachdash.mail.delivery"), messages);
					assertTrue(messages.contains("APP_BASE_URL"), messages);
				});

		// and the same for an https URL that points at the loopback host
		for (String baseUrl : new String[] { "https://localhost", "HTTPS://127.0.0.1" }) {
			assertRefused("response", baseUrl);
		}
	}

	@Test
	@DisplayName("[accounts/R17-S4] Allowed combinations start")
	void allowedCombinationsStart() {
		// given no other problem in the configuration
		// when the application starts with response and a plain http URL, and with smtp and an https URL
		runner.withPropertyValues("teachdash.mail.delivery=response", "APP_BASE_URL=http://localhost:5173")
				.run(context -> {
					// then the first start succeeds
					assertNull(context.getStartupFailure());
				});
		runner.withPropertyValues("teachdash.mail.delivery=smtp", "APP_BASE_URL=https://teachdash.example")
				.run(context -> {
					// and the second start succeeds
					assertNull(context.getStartupFailure());
				});
	}

	@Test
	@DisplayName("[accounts/R17-S5] An unknown or blank mode stops start-up")
	void anUnknownOrBlankModeStopsStartUp() {
		// given teachdash.mail.delivery set in turn to "mail" and to a blank value
		// when the application starts with each
		for (String mode : new String[] { "mail", " " }) {
			runner.withPropertyValues("teachdash.mail.delivery=" + mode, "APP_BASE_URL=http://localhost:5173")
					.run(context ->
					// then the start fails
					assertNotNull(context.getStartupFailure(), "mode '" + mode + "' started"));
		}
	}

	private void assertRefused(String mode, String baseUrl) {
		runner.withPropertyValues("teachdash.mail.delivery=" + mode, "APP_BASE_URL=" + baseUrl).run(context -> {
			// then the start fails with a message that names teachdash.mail.delivery and APP_BASE_URL
			assertNotNull(context.getStartupFailure(), "base URL '" + baseUrl + "' started");
			String messages = causes(context.getStartupFailure());
			assertTrue(messages.contains("teachdash.mail.delivery"), messages);
			assertTrue(messages.contains("APP_BASE_URL"), messages);
		});
	}

	private void assertStarts(String mode, String baseUrl) {
		runner.withPropertyValues("teachdash.mail.delivery=" + mode, "APP_BASE_URL=" + baseUrl)
				.run(context -> assertNull(context.getStartupFailure(), "base URL '" + baseUrl + "' refused"));
	}

	@Test
	@DisplayName("[accounts/R17-S7] Response mode with a host that is not loopback stops start-up")
	void responseModeWithANonLoopbackHostStopsStartUp() {
		// given teachdash.mail.delivery=response
		// when the application starts with APP_BASE_URL "http://school.example" and, in turn, "http://192.168.1.10:8081"
		for (String baseUrl : new String[] { "http://school.example", "http://192.168.1.10:8081" }) {
			assertRefused("response", baseUrl);
		}
	}

	@Test
	@DisplayName("[accounts/R17-S8] A host that only looks like loopback stops start-up")
	void aHostThatOnlyLooksLikeLoopbackStopsStartUp() {
		// given teachdash.mail.delivery=response
		// when the application starts with APP_BASE_URL "http://localhost.evil.example" and, in turn, "http://localhost@evil.example"
		for (String baseUrl : new String[] { "http://localhost.evil.example", "http://localhost@evil.example" }) {
			assertRefused("response", baseUrl);
		}
	}

	@Test
	@DisplayName("[accounts/R17-S9] Loopback hosts start in response mode")
	void loopbackHostsStartInResponseMode() {
		// given teachdash.mail.delivery=response and no other problem in the configuration
		// when the application starts with APP_BASE_URL "http://127.0.0.1:5173", "http://[::1]:8081" and "HTTP://LOCALHOST:8081" in turn
		// then all three starts succeed
		for (String baseUrl : new String[] { "http://127.0.0.1:5173", "http://[::1]:8081", "HTTP://LOCALHOST:8081" }) {
			assertStarts("response", baseUrl);
		}
	}

	@Test
	@DisplayName("[accounts/R17-S10] A base URL with no host or that cannot be parsed stops start-up")
	void aBaseUrlWithNoHostOrThatCannotBeParsedStopsStartUp() {
		// given teachdash.mail.delivery=response
		// when the application starts with APP_BASE_URL "localhost:8081", a blank value, "http://school example" and "http:///x" in turn
		for (String baseUrl : new String[] { "localhost:8081", "", "http://school example", "http:///x" }) {
			assertRefused("response", baseUrl);
		}
	}

	@Test
	@DisplayName("[accounts/R17-S11] Smtp mode starts on any base URL")
	void smtpModeStartsOnAnyBaseUrl() {
		// given smtp mode and no other problem in the configuration
		// when the application starts with APP_BASE_URL "http://school.example" and, in turn, "https://teachdash.example"
		// then both starts succeed
		for (String baseUrl : new String[] { "http://school.example", "https://teachdash.example" }) {
			assertStarts("smtp", baseUrl);
		}
	}

	@Test
	@DisplayName("[accounts/R17-S12] A scheme other than http stops start-up")
	void aSchemeOtherThanHttpStopsStartUp() {
		// given teachdash.mail.delivery=response
		// when the application starts with APP_BASE_URL "ftp://localhost" and, in turn, "//localhost"
		for (String baseUrl : new String[] { "ftp://localhost", "//localhost" }) {
			assertRefused("response", baseUrl);
		}
	}
}
