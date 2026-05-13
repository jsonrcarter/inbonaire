
import { google } from 'googleapis';
import { logger } from './logger';

let calendar: any = null;

// Initialize Google Calendar API
try {
  if (process.env.GOOGLE_CLOUD_SERVICE_ACCOUNT) {
    const credentials = JSON.parse(process.env.GOOGLE_CLOUD_SERVICE_ACCOUNT);
    
    const auth = new google.auth.GoogleAuth({
      credentials: credentials,
      scopes: ['https://www.googleapis.com/auth/calendar']
    });
    
    calendar = google.calendar({ version: 'v3', auth });
    logger.info('Google Calendar API initialized successfully');
  } else {
    logger.warn('Google Calendar credentials not found');
  }
} catch (error) {
  logger.error('Failed to initialize Google Calendar:', error);
}

// Create a calendar event
export const createCalendarEvent = async (event: {
  summary: string;
  description?: string;
  start: { dateTime: string; timeZone: string };
  end: { dateTime: string; timeZone: string };
  attendees?: Array<{ email: string }>;
}) => {
  try {
    if (!calendar) {
      throw new Error('Google Calendar not initialized');
    }
    
    const response = await calendar.events.insert({
      calendarId: 'primary',
      requestBody: event
    });
    
    return response.data;
  } catch (error: any) {
    logger.error('Error creating calendar event:', error);
    throw new Error(`Calendar event creation failed: ${error.message}`);
  }
};

// Get calendar events
export const getCalendarEvents = async (timeMin: string, timeMax: string) => {
  try {
    if (!calendar) {
      throw new Error('Google Calendar not initialized');
    }
    
    const response = await calendar.events.list({
      calendarId: 'primary',
      timeMin: timeMin,
      timeMax: timeMax,
      singleEvents: true,
      orderBy: 'startTime'
    });
    
    return response.data.items || [];
  } catch (error: any) {
    logger.error('Error getting calendar events:', error);
    throw new Error(`Calendar events retrieval failed: ${error.message}`);
  }
};

export { calendar };
