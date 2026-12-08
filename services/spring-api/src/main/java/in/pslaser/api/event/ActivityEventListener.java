package in.pslaser.api.event;

import in.pslaser.api.activity.ActivityService;
import in.pslaser.api.event.DomainEvents.EstimateCalculated;
import in.pslaser.api.event.DomainEvents.QuoteSaved;
import in.pslaser.api.event.DomainEvents.UserLoggedIn;
import in.pslaser.api.event.DomainEvents.UserRegistered;
import java.util.LinkedHashMap;
import java.util.Map;
import org.springframework.context.event.EventListener;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;

/**
 * Messaging consumers. Each handler runs on the async pool ({@code @Async}) so HTTP requests
 * return immediately; the work is to write a MongoDB activity document.
 */
@Component
public class ActivityEventListener {

	private final ActivityService activity;

	public ActivityEventListener(ActivityService activity) {
		this.activity = activity;
	}

	@Async
	@EventListener
	public void onLogin(UserLoggedIn e) {
		activity.record(e.success() ? "LOGIN" : "LOGIN_FAILED", e.email(),
				e.success() ? "User logged in" : "Failed login attempt",
				details("userId", e.userId(), "role", e.role()));
	}

	@Async
	@EventListener
	public void onRegister(UserRegistered e) {
		activity.record("REGISTER", e.email(), "Customer registered", details("userId", e.userId()));
	}

	@Async
	@EventListener
	public void onEstimate(EstimateCalculated e) {
		activity.record("ESTIMATE", "public", "Estimate calculated",
				details("materialCode", e.materialCode(), "thicknessMm", e.thicknessMm().toPlainString(),
						"quantity", e.quantity(), "total", e.total().toPlainString()));
	}

	@Async
	@EventListener
	public void onQuoteSaved(QuoteSaved e) {
		activity.record("QUOTE_SAVED", e.customerPhone(), "Quote " + e.quoteNo() + " saved",
				details("quoteNo", e.quoteNo(), "amountInr", e.amountInr().toPlainString()));
	}

	private static Map<String, Object> details(Object... kv) {
		Map<String, Object> map = new LinkedHashMap<>();
		for (int i = 0; i + 1 < kv.length; i += 2) {
			if (kv[i + 1] != null) {
				map.put(String.valueOf(kv[i]), kv[i + 1]);
			}
		}
		return map;
	}
}
