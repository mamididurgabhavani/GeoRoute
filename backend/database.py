
import sqlite3


def get_connection():
    return sqlite3.connect("georoute.db")


def create_table():

    connection = get_connection()
    cursor = connection.cursor()

    cursor.execute("""
        CREATE TABLE IF NOT EXISTS history (
            id INTEGER PRIMARY KEY AUTOINCREMENT,
            source TEXT NOT NULL,
            destination TEXT NOT NULL,
            distance REAL NOT NULL,
            created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP
        )
    """)

    connection.commit()
    connection.close()


def save_history(source, destination, distance):

    connection = get_connection()
    cursor = connection.cursor()

    cursor.execute(
        """
        INSERT INTO history (source, destination, distance)
        VALUES (?, ?, ?)
        """,
        (source, destination, distance)
    )

    connection.commit()
    connection.close()


def get_history():

    connection = get_connection()
    cursor = connection.cursor()

    cursor.execute("""
        SELECT id, source, destination, distance, created_at
        FROM history
        ORDER BY id DESC
    """)

    records = cursor.fetchall()
    connection.close()

    return records
