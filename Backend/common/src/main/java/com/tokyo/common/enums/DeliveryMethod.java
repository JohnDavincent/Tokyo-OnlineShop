package com.tokyo.common.enums;

public enum DeliveryMethod {
    PICKUP("Ambil di Toko", "Pickup • Ambil langsung di toko", false),
    LOCAL_DELIVERY("Antar Sekitar Guntung", "Delivery • Sekitar Guntung", true),
    OUTSIDE_DELIVERY("Antar Luar Guntung", "Delivery • Luar Guntung", true);

    private final String label;
    private final String description;
    private final boolean requiresAddress;

    DeliveryMethod(String label, String description, boolean requiresAddress) {
        this.label = label;
        this.description = description;
        this.requiresAddress = requiresAddress;
    }

    public String getLabel() {
        return label;
    }

    public String getDescription() {
        return description;
    }

    public boolean isRequiresAddress() {
        return requiresAddress;
    }
}
