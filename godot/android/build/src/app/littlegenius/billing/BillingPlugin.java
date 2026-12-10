package app.littlegenius.billing;

import android.app.Activity;
import androidx.annotation.NonNull;

import com.android.billingclient.api.AcknowledgePurchaseParams;
import com.android.billingclient.api.BillingClient;
import com.android.billingclient.api.BillingClientStateListener;
import com.android.billingclient.api.BillingFlowParams;
import com.android.billingclient.api.BillingResult;
import com.android.billingclient.api.PendingPurchasesParams;
import com.android.billingclient.api.ProductDetails;
import com.android.billingclient.api.Purchase;
import com.android.billingclient.api.QueryProductDetailsParams;
import com.android.billingclient.api.QueryPurchasesParams;

import org.godotengine.godot.Godot;
import org.godotengine.godot.plugin.GodotPlugin;
import org.godotengine.godot.plugin.SignalInfo;
import org.godotengine.godot.plugin.UsedByGodot;

import java.util.Collections;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;

/**
 * Minimal Google Play Billing bridge for Little Genius: one-time (in-app) products only.
 * GDScript side: godot/game/shop.gd. Signals: connected(), product(id, price),
 * purchased(id), owned(id, is_owned), failed(message).
 */
public class BillingPlugin extends GodotPlugin {
    private BillingClient client;
    private final Map<String, ProductDetails> details = new HashMap<>();

    public BillingPlugin(Godot godot) { super(godot); }

    @NonNull @Override public String getPluginName() { return "LGBilling"; }

    @NonNull @Override public Set<SignalInfo> getPluginSignals() {
        Set<SignalInfo> s = new HashSet<>();
        s.add(new SignalInfo("connected"));
        s.add(new SignalInfo("product", String.class, String.class));
        s.add(new SignalInfo("purchased", String.class));
        s.add(new SignalInfo("owned", String.class, Boolean.class));
        s.add(new SignalInfo("failed", String.class));
        return s;
    }

    @UsedByGodot public void startConnection() {
        Activity a = getActivity();
        if (a == null) { emitSignal("failed", "No activity."); return; }
        client = BillingClient.newBuilder(a)
                .setListener(this::onPurchasesUpdated)
                .enablePendingPurchases(PendingPurchasesParams.newBuilder().enableOneTimeProducts().build())
                .build();
        connect();
    }

    private void connect() {
        client.startConnection(new BillingClientStateListener() {
            @Override public void onBillingSetupFinished(@NonNull BillingResult r) {
                if (r.getResponseCode() == BillingClient.BillingResponseCode.OK) emitSignal("connected");
                else emitSignal("failed", "Google Play is not available right now.");
            }
            @Override public void onBillingServiceDisconnected() { /* reconnect on next call */ }
        });
    }

    private boolean ready() {
        if (client == null) return false;
        if (!client.isReady()) { connect(); emitSignal("failed", "Connecting to Google Play… please try again in a moment."); return false; }
        return true;
    }

    @UsedByGodot public void queryProduct(String id) {
        if (!ready()) return;
        QueryProductDetailsParams p = QueryProductDetailsParams.newBuilder().setProductList(Collections.singletonList(
                QueryProductDetailsParams.Product.newBuilder().setProductId(id).setProductType(BillingClient.ProductType.INAPP).build())).build();
        client.queryProductDetailsAsync(p, (r, result) -> {
            if (r.getResponseCode() != BillingClient.BillingResponseCode.OK) return;
            for (ProductDetails d : result.getProductDetailsList()) {
                details.put(d.getProductId(), d);
                ProductDetails.OneTimePurchaseOfferDetails o = d.getOneTimePurchaseOfferDetails();
                emitSignal("product", d.getProductId(), o != null ? o.getFormattedPrice() : "");
            }
        });
    }

    @UsedByGodot public void purchase(String id) {
        if (!ready()) return;
        ProductDetails d = details.get(id);
        if (d == null) { queryProduct(id); emitSignal("failed", "The store is still loading. Please try again."); return; }
        BillingFlowParams f = BillingFlowParams.newBuilder().setProductDetailsParamsList(Collections.singletonList(
                BillingFlowParams.ProductDetailsParams.newBuilder().setProductDetails(d).build())).build();
        Activity a = getActivity();
        runOnUiThread(() -> {
            BillingResult r = client.launchBillingFlow(a, f);
            if (r.getResponseCode() != BillingClient.BillingResponseCode.OK) emitSignal("failed", "Could not open Google Play (" + r.getResponseCode() + ").");
        });
    }

    @UsedByGodot public void queryOwned(String id) {
        if (!ready()) return;
        client.queryPurchasesAsync(QueryPurchasesParams.newBuilder().setProductType(BillingClient.ProductType.INAPP).build(), (r, list) -> {
            if (r.getResponseCode() != BillingClient.BillingResponseCode.OK) { emitSignal("failed", "Could not check purchases (offline?)."); return; }
            boolean has = false;
            for (Purchase p : list) {
                if (p.getProducts().contains(id) && p.getPurchaseState() == Purchase.PurchaseState.PURCHASED) { has = true; acknowledge(p); }
            }
            emitSignal("owned", id, has);
        });
    }

    private void onPurchasesUpdated(BillingResult r, List<Purchase> list) {
        int code = r.getResponseCode();
        if (code == BillingClient.BillingResponseCode.OK && list != null) {
            for (Purchase p : list) {
                if (p.getPurchaseState() == Purchase.PurchaseState.PURCHASED) {
                    acknowledge(p);
                    for (String id : p.getProducts()) emitSignal("purchased", id);
                } else if (p.getPurchaseState() == Purchase.PurchaseState.PENDING) {
                    emitSignal("failed", "Payment is pending. The game unlocks when it completes.");
                }
            }
        } else if (code == BillingClient.BillingResponseCode.ITEM_ALREADY_OWNED) {
            emitSignal("purchased", "full_game");
        } else if (code == BillingClient.BillingResponseCode.USER_CANCELED) {
            emitSignal("failed", "Purchase cancelled.");
        } else {
            emitSignal("failed", "Purchase did not complete (" + code + ").");
        }
    }

    /** Google refunds purchases that are not acknowledged within 3 days. */
    private void acknowledge(Purchase p) {
        if (p.isAcknowledged()) return;
        client.acknowledgePurchase(AcknowledgePurchaseParams.newBuilder().setPurchaseToken(p.getPurchaseToken()).build(), r -> { });
    }
}
