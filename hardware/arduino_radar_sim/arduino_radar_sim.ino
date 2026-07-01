/*
  Simulated Microwave Radar (RCWL-0516 / JWS-D6)
  
  Connect a push button to pin 2 and GND. 
  When pressed, it simulates a "Motion Detected" event and sends it over Serial.
  Our Python AI Edge Node will read this Serial data to fuse with the YOLO vision.
*/

const int BUTTON_PIN = 2;

// Variables for debounce
int lastButtonState = HIGH;
unsigned long lastDebounceTime = 0;
unsigned long debounceDelay = 50;

void setup() {
  Serial.begin(115200);
  pinMode(BUTTON_PIN, INPUT_PULLUP);
  
  Serial.println("RADAR_SIM_STARTED");
}

void loop() {
  int reading = digitalRead(BUTTON_PIN);
  
  if (reading != lastButtonState) {
    lastDebounceTime = millis();
  }

  if ((millis() - lastDebounceTime) > debounceDelay) {
    if (reading == LOW) { // Button pressed
      Serial.println("MOTION_DETECTED");
      // Simulate the delay of the radar staying "HIGH"
      delay(2000); 
    }
  }
  
  lastButtonState = reading;
}
