package com.github.junsang3101.ildan.map;

public class LocationPoint {
    private String name;
    private double latitude;
    private double longtitude;

    public LocationPoint (String name, double latitude, double longtitude) {
        this.name = name;
        this.latitude = latitude;
        this.longtitude = longtitude;
    }
    public void setLatitude(double newLatitude) {
        latitude = newLatitude;
    }
    public void setLongtitude(double newLongtitude) {
        longtitude = newLongtitude;
    }
    public String getName() {
        return name;
    }
    public double getLatitude() {
        return latitude;
    }
    public double getLongtitude() {
        return longtitude;
    }
}
